"""Part 6: coupon validation, order placement, tracking.

Rules: stock is checked and decremented (combos decrement their components);
delivery comes from settings (flat 70 by default, or per-district); COD has no
advance plan, bKash/online must pick an enabled 50/75/100 plan; bKash manual
needs a TrxID; online is enabled but unconfigured by default, so the order is
saved payment-pending with setup instructions and no money is taken.
Prices always come from the database, never from the client.
"""
import secrets
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import serializers as sz
from ..database import get_db
from ..deps import optional_customer
from ..models import Combo, Coupon, District, Order, OrderItem, Payment, Product
from ..providers import payment_instructions, send_email, send_sms
from ..schemas import CouponIn, OrderIn
from ..settings_service import advance_plans, all_settings

router = APIRouter(tags=["orders"])


def check_coupon(db, code, subtotal):
    if not code:
        return None, 0.0, False, ""
    c = db.scalar(select(Coupon).where(Coupon.code == code.strip().upper(), Coupon.is_active.is_(True)))
    if not c:
        return None, 0.0, False, "This coupon code is not valid."
    now = datetime.utcnow()
    if (c.starts_at and now < c.starts_at) or (c.ends_at and now > c.ends_at):
        return None, 0.0, False, "This coupon is not active right now."
    if c.usage_limit and c.used_count >= c.usage_limit:
        return None, 0.0, False, "This coupon has been fully used."
    if subtotal < float(c.min_subtotal or 0):
        return None, 0.0, False, f"Spend at least {float(c.min_subtotal):.0f} BDT to use {c.code}."
    if c.discount_type == "free_delivery":
        return c, 0.0, True, f"{c.code} applied: free delivery."
    if c.discount_type == "percent":
        d = subtotal * float(c.discount_value) / 100
        if c.max_discount:
            d = min(d, float(c.max_discount))
    else:
        d = float(c.discount_value)
    d = round(min(d, subtotal), 2)
    return c, d, False, f"{c.code} applied: {d:.0f} BDT off."


@router.post("/coupons/validate")
def validate_coupon(data: CouponIn, db: Session = Depends(get_db)):
    c, discount, free, message = check_coupon(db, data.code, data.subtotal)
    return {"valid": c is not None, "discount": discount, "free_delivery": free,
            "code": data.code.strip().upper(), "message": message}


@router.post("/orders", status_code=201)
def create_order(data: OrderIn, db: Session = Depends(get_db), user=Depends(optional_customer)):
    if not data.items:
        raise HTTPException(400, "Your cart is empty")
    cfg = all_settings(db)
    method = (data.payment.method or "cod").lower()
    if method not in ("cod", "bkash", "online"):
        raise HTTPException(400, f"Unknown payment method: {method}")
    if not cfg.get(f"payment_{method}.enabled", True):
        raise HTTPException(400, f"{method} payment is switched off in store settings")
    plan = data.payment.advance_plan
    if method == "cod":
        if plan is not None:
            raise HTTPException(400, "Cash on delivery has no advance plan")
    else:
        if plan not in advance_plans(cfg):
            raise HTTPException(400, f"Choose an advance plan: {advance_plans(cfg)}")
        if method == "bkash" and cfg.get("payment_bkash.mode", "manual") == "manual" \
                and not (data.payment.trxid or "").strip():
            raise HTTPException(400, "Enter your bKash TrxID")

    lines, subtotal, free_flag = [], 0.0, False
    for item in data.items:
        if item.type == "combo":
            c = db.scalar(select(Combo).where(Combo.slug == item.slug, Combo.status == "active"))
            if not c:
                raise HTTPException(404, f"Combo not found: {item.slug}")
            for ci in c.items:
                need = ci.quantity * item.quantity
                if ci.product.stock_quantity < need:
                    raise HTTPException(400, f"Not enough stock for {c.title} ({ci.product.title})")
            for ci in c.items:
                ci.product.stock_quantity -= ci.quantity * item.quantity
                ci.product.sold_count = (ci.product.sold_count or 0) + ci.quantity * item.quantity
            lines.append(("combo", c, item.quantity))
            subtotal += float(c.price) * item.quantity
        else:
            p = db.scalar(select(Product).where(Product.slug == item.slug, Product.status == "active"))
            if not p:
                raise HTTPException(404, f"Product not found: {item.slug}")
            if p.stock_quantity < item.quantity and "pre_order" not in p.flags:
                raise HTTPException(400, f"{p.title} is out of stock" if p.stock_quantity == 0
                                    else f"Only {p.stock_quantity} left of {p.title}")
            p.stock_quantity = max(0, p.stock_quantity - item.quantity)
            p.sold_count = (p.sold_count or 0) + item.quantity
            free_flag = free_flag or "free_delivery" in p.flags
            lines.append(("product", p, item.quantity))
            subtotal += float(p.price) * item.quantity
    subtotal = round(subtotal, 2)

    coupon, discount, coupon_free, msg = check_coupon(db, data.coupon_code, subtotal)
    if data.coupon_code and coupon is None:
        db.rollback()
        raise HTTPException(400, msg)

    district = db.scalar(select(District).where(District.name == data.shipping.district)) \
        if data.shipping.district else None
    charge = float(district.delivery_charge) if (district and cfg.get("delivery.mode") == "district") \
        else float(cfg.get("delivery.flat_charge", 70))
    free_above = float(cfg.get("delivery.free_above", 0) or 0)
    if coupon_free or (free_above and subtotal >= free_above) or \
            (free_flag and cfg.get("delivery.free_delivery_flag", True)):
        charge = 0.0
    total = round(subtotal - discount + charge, 2)
    advance = round(total * plan / 100, 2) if plan else total

    thana = next((t for t in district.thanas if t.name == data.shipping.thana), None) if district else None
    order = Order(
        order_number=f"NB-{datetime.utcnow():%Y%m%d}-{secrets.randbelow(900000) + 100000}",
        customer_id=user.id if user else None, ship_full_name=data.shipping.full_name,
        ship_phone=data.shipping.phone, ship_email=data.shipping.email, ship_address=data.shipping.address,
        ship_district_id=district.id if district else None, ship_thana_id=thana.id if thana else None,
        ship_district_name=data.shipping.district, ship_thana_name=data.shipping.thana,
        coupon_id=coupon.id if coupon else None, subtotal=subtotal, discount_total=discount,
        delivery_charge=charge, total=total, notes=data.notes, status="pending")
    db.add(order)
    db.flush()
    for typ, obj, qty in lines:
        db.add(OrderItem(order_id=order.id, item_type=typ,
                         product_id=obj.id if typ == "product" else None,
                         combo_id=obj.id if typ == "combo" else None, title_snapshot=obj.title,
                         sku_snapshot=obj.sku, slug_snapshot=obj.slug, image_path_snapshot=obj.image_path,
                         unit_price=float(obj.price), quantity=qty))
    info = payment_instructions(cfg, method, total, advance, plan)
    db.add(Payment(order_id=order.id, method=method, advance_plan=plan,
                   amount_due=info["amount_due"], amount_paid=0, status=info["status"],
                   gateway=info["gateway"], gateway_reference=(data.payment.trxid or None),
                   payer_phone=data.payment.payer_phone, instructions=info["message"]))
    if coupon:
        coupon.used_count += 1
    db.commit()
    db.refresh(order)
    try:  # notifications never fail an order
        send_sms(cfg, order.ship_phone, (cfg.get("sms.order_template") or "").format(
            order_number=order.order_number, total=total))
        if order.ship_email:
            send_email(cfg, order.ship_email, f"Natural Bazar order {order.order_number}",
                       f"Thank you. Order {order.order_number}, total {total} BDT. {info['message']}")
    except Exception:
        pass
    out = sz.order(order)
    out["payment"] = {**(out["payment"] or {}), **info, "trxid": data.payment.trxid}
    out["instructions"] = info["message"]
    return out


@router.get("/track/{order_number}")
def track(order_number: str, db: Session = Depends(get_db)):
    o = db.scalar(select(Order).where(Order.order_number == order_number.strip()))
    if not o:
        raise HTTPException(404, "No order found with that number")
    steps = ["pending", "confirmed", "processing", "shipped", "delivered"]
    idx = steps.index(o.status) if o.status in steps else -1
    d = sz.order(o)
    # Anyone with the order number can call this, and numbers are guessable
    # (date + 6 digits), so never return the street address, email or full phone.
    # The signed-in owner gets the full order from /me/orders/{number}.
    s = d["shipping"]
    phone = (s.get("phone") or "").strip()
    d["shipping"] = {"full_name": (s.get("full_name") or "").split(" ")[0] or None,
                     "phone": f"{phone[:-8]}{'•' * 5}{phone[-3:]}" if len(phone) >= 8 else None,
                     "email": None, "address": None,
                     "district": s.get("district"), "thana": s.get("thana")}
    if d.get("payment"):
        d["payment"] = {**d["payment"], "payer_phone": None, "trxid": None}
    return {**d, "timeline": [{"status": s, "label": s.replace("_", " ").title(),
                                         "done": idx >= i, "current": idx == i}
                                        for i, s in enumerate(steps)]}
