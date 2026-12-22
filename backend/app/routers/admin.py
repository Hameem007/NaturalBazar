"""Part 8 admin/CMS. Every route needs a bearer token with role=admin.

Generic CRUD for catalog/CMS resources (accepts column fields plus friendly
*_slug / flags / gallery / items for products and combos), orders, customers,
review moderation, tickets, and settings with masked secrets.
"""
import json
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import serializers as sz
from ..database import get_db
from ..deps import admin_customer
from ..models import (Banner, Brand, Category, Combo, ComboItem, Coupon, Customer,
                      HomeSection, Order, Page, Product, ProductFlag, ProductGroup,
                      ProductImage, Review, Setting, SupportTicket, Testimonial,
                      ORDER_STATUSES)
from ..schemas import SettingsIn
from ..settings_service import is_masked, mask
from .catalog import refresh_rating
from .me import ticket as ticket_dict

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(admin_customer)])

RESOURCES = {
    "products": (Product, lambda p: sz.product(p, extra=True)),
    "categories": (Category, lambda c: sz.category(c)),
    "brands": (Brand, sz.brand),
    "combos": (Combo, lambda c: sz.combo(c, extra=True)),
    "coupons": (Coupon, sz.coupon),
    "banners": (Banner, sz.banner),
    "testimonials": (Testimonial, sz.testimonial),
    "pages": (Page, sz.page),
    "home-sections": (HomeSection, sz.section),
}


def resolve_slugs(db, model, data: dict):
    """Turn category_slug / brand_slug / ... into FK ids; pop non-column keys."""
    special = {k: data.pop(k) for k in ("flags", "gallery", "items", "children", "brand_name",
                                        "rating_average", "rating_count", "type") if k in data}
    mapping = {"category_slug": ("category_id", Category), "subcategory_slug": ("subcategory_id", Category),
               "brand_slug": ("brand_id", Brand), "product_group_slug": ("product_group_id", ProductGroup),
               "parent_slug": ("parent_id", Category)}
    for key, (col, m) in mapping.items():
        if key in data:
            slug = data.pop(key)
            if col in model.__table__.columns:
                row = db.scalar(select(m).where(m.slug == slug)) if slug else None
                if slug and not row:
                    raise HTTPException(400, f"Unknown {key}: {slug}")
                data[col] = row.id if row else None
    cols = set(model.__table__.columns.keys()) - {"id", "created_at", "updated_at"}
    return {k: v for k, v in data.items() if k in cols}, special


FRIENDLY = {"category_id": "category_slug", "subcategory_id": "subcategory_slug", "brand_id": "brand_slug",
            "product_group_id": "product_group_slug", "parent_id": "parent_slug"}


def check_required(model, fields: dict, creating: bool):
    """422 with the field names, instead of a database NOT NULL crash."""
    missing = []
    for col in list(model.__table__.columns):
        if col.primary_key or col.nullable or col.name in ("created_at", "updated_at"):
            continue
        has_default = col.default is not None or col.server_default is not None
        if col.name in fields:
            v = fields[col.name]
            if v is None or (isinstance(v, str) and not v.strip()):
                if has_default:
                    del fields[col.name]  # blank optional box (e.g. sort order): keep the default / old value
                else:
                    missing.append(col.name)
        elif creating and not has_default:
            missing.append(col.name)
    if missing:
        names = ", ".join(FRIENDLY.get(m, m) for m in missing)
        raise HTTPException(422, f"Please fill in: {names}.")


def apply_special(db, obj, special):
    if isinstance(obj, Product):
        if "flags" in special:
            obj.flag_rows = [ProductFlag(flag=f) for f in (special["flags"] or [])]
        if "gallery" in special:
            obj.images = [ProductImage(path=p, sort_order=i, is_primary=i == 0)
                          for i, p in enumerate(special["gallery"] or [])]
    if isinstance(obj, Combo) and "items" in special:
        rows = []
        for i, it in enumerate(special["items"] or []):
            p = db.scalar(select(Product).where(Product.slug == it.get("product_slug")))
            if p:
                rows.append(ComboItem(product_id=p.id, quantity=it.get("quantity", 1), sort_order=i + 1))
        obj.items = rows


@router.get("/stats")
def stats(db: Session = Depends(get_db)):
    count = lambda m, *w: db.scalar(select(func.count()).select_from(m).where(*w)) or 0
    revenue = db.scalar(select(func.coalesce(func.sum(Order.total), 0))
                        .where(Order.status != "cancelled")) or 0
    by_status = {s: count(Order, Order.status == s) for s in ORDER_STATUSES}
    return {"products": count(Product), "combos": count(Combo), "categories": count(Category),
            "brands": count(Brand), "orders": count(Order), "customers": count(Customer),
            "reviews": count(Review), "pending_reviews": count(Review, Review.status == "pending"),
            "open_tickets": count(SupportTicket, SupportTicket.status == "open"),
            "low_stock": count(Product, Product.stock_quantity <= 5, Product.status == "active"),
            "revenue": float(revenue), "orders_by_status": by_status,
            "recent_orders": [sz.order(o, admin=True) for o in db.scalars(
                select(Order).order_by(Order.placed_at.desc()).limit(10))]}


@router.get("/orders")
def admin_orders(status: str | None = None, db: Session = Depends(get_db)):
    q = select(Order).order_by(Order.placed_at.desc())
    if status:
        q = q.where(Order.status == status)
    rows = list(db.scalars(q))
    return {"items": [sz.order(o, admin=True) for o in rows], "total": len(rows)}


@router.patch("/orders/{order_id}")
def update_order(order_id: int, data: dict = Body(...), db: Session = Depends(get_db)):
    o = db.get(Order, order_id) or db.scalar(select(Order).where(Order.order_number == str(order_id)))
    if not o:
        raise HTTPException(404, "Order not found")
    if "status" in data:
        if data["status"] not in ORDER_STATUSES:
            raise HTTPException(400, f"Status must be one of {ORDER_STATUSES}")
        o.status = data["status"]
        # Delivered means the rider collected whatever was still owed (COD, or the
        # rest after a bKash advance), unless staff record a figure themselves.
        if o.status == "delivered" and o.payments and "amount_paid" not in data:
            p = o.payments[0]
            if float(p.amount_paid or 0) < float(o.total):
                p.amount_paid = o.total
                p.status = "paid"
    if o.payments and ("payment_status" in data or "amount_paid" in data):
        p = o.payments[0]
        if "amount_paid" in data:
            p.amount_paid = data["amount_paid"]
        if "payment_status" in data:
            p.status = data["payment_status"]
    db.commit()
    return sz.order(o, admin=True)


@router.get("/customers")
def admin_customers(db: Session = Depends(get_db)):
    rows = list(db.scalars(select(Customer).order_by(Customer.id)))
    out = []
    for c in rows:
        n = db.scalar(select(func.count()).select_from(Order).where(Order.customer_id == c.id)) or 0
        out.append({**sz.customer(c), "is_active": c.is_active, "orders": n,
                    "created_at": c.created_at.isoformat() if c.created_at else None})
    return {"items": out, "total": len(out)}


@router.get("/reviews")
def admin_reviews(status: str | None = None, db: Session = Depends(get_db)):
    q = select(Review).order_by(Review.created_at.desc())
    if status:
        q = q.where(Review.status == status)
    rows = list(db.scalars(q))
    return {"items": [sz.review(r) for r in rows], "total": len(rows)}


@router.patch("/reviews/{review_id}")
def update_review(review_id: int, data: dict = Body(...), db: Session = Depends(get_db)):
    r = db.get(Review, review_id)
    if not r:
        raise HTTPException(404, "Review not found")
    if data.get("status") in ("pending", "approved", "rejected"):
        r.status = data["status"]
        db.flush()
        refresh_rating(db, r.product)
    db.commit()
    return sz.review(r)


@router.get("/tickets")
def admin_tickets(db: Session = Depends(get_db)):
    rows = list(db.scalars(select(SupportTicket).order_by(SupportTicket.created_at.desc())))
    return {"items": [ticket_dict(t) for t in rows], "total": len(rows)}


@router.patch("/tickets/{ticket_id}")
def update_ticket(ticket_id: int, data: dict = Body(...), db: Session = Depends(get_db)):
    t = db.get(SupportTicket, ticket_id)
    if not t:
        raise HTTPException(404, "Ticket not found")
    if "status" in data and data["status"] not in ("open", "in_progress", "resolved", "closed"):
        raise HTTPException(400, "Status must be one of open, in_progress, resolved, closed")
    if data.get("status"):
        t.status = data["status"]
    if "reply" in data:
        reply = (data.get("reply") or "").strip()
        t.admin_reply = reply or None
        t.replied_at = datetime.utcnow() if reply else None
        if reply and t.status == "open" and "status" not in data:
            t.status = "in_progress"
    db.commit()
    return ticket_dict(t)


@router.get("/settings")
def get_settings(db: Session = Depends(get_db)):
    groups: dict[str, list] = {}
    for s in db.scalars(select(Setting).order_by(Setting.sort_order)):
        try:
            value = json.loads(s.value) if s.value is not None else None
        except Exception:
            value = s.value
        groups.setdefault(s.group, []).append({
            "key": s.key, "value": mask(value) if s.is_secret else value, "group": s.group,
            "is_secret": s.is_secret, "masked": bool(s.is_secret and value), "label": s.label,
            "type": s.type, "options": s.options, "help_text": s.help_text,
            "updated_at": s.updated_at.isoformat() if s.updated_at else None})
    return {"groups": groups}


@router.put("/settings")
def put_settings(data: SettingsIn, db: Session = Depends(get_db)):
    updated, ignored = [], []
    for key, value in data.values.items():
        s = db.scalar(select(Setting).where(Setting.key == key))
        if not s:
            ignored.append(key)
            continue
        if s.is_secret and is_masked(value):
            ignored.append(key)  # masked placeholder sent back unchanged: keep the real secret
            continue
        if s.type == "boolean" and isinstance(value, str):
            value = value.lower() in ("1", "true", "yes", "on")
        if s.type == "number" and isinstance(value, str) and value != "":
            value = float(value) if "." in value else int(value)
        s.value = json.dumps(value)
        updated.append(key)
    db.commit()
    return {"ok": True, "updated": updated, "ignored": ignored, **get_settings(db)}


# Generic CRUD last, so /orders etc. above win.
@router.get("/{resource}")
def list_resource(resource: str, db: Session = Depends(get_db)):
    if resource not in RESOURCES:
        raise HTTPException(404, f"Unknown resource: {resource}")
    model, ser = RESOURCES[resource]
    order = model.sort_order if hasattr(model, "sort_order") else model.id
    rows = list(db.scalars(select(model).order_by(order, model.id)))
    return {"items": [ser(r) for r in rows], "total": len(rows)}


@router.post("/{resource}", status_code=201)
def create_resource(resource: str, data: dict[str, Any] = Body(...), db: Session = Depends(get_db)):
    if resource not in RESOURCES:
        raise HTTPException(404, f"Unknown resource: {resource}")
    model, ser = RESOURCES[resource]
    fields, special = resolve_slugs(db, model, dict(data))
    check_required(model, fields, creating=True)
    obj = model(**fields)
    db.add(obj)
    db.flush()
    apply_special(db, obj, special)
    db.commit()
    db.refresh(obj)
    return ser(obj)


@router.patch("/{resource}/{item_id}")
def update_resource(resource: str, item_id: int, data: dict[str, Any] = Body(...),
                    db: Session = Depends(get_db)):
    if resource not in RESOURCES:
        raise HTTPException(404, f"Unknown resource: {resource}")
    model, ser = RESOURCES[resource]
    obj = db.get(model, item_id)
    if not obj:
        raise HTTPException(404, "Not found")
    fields, special = resolve_slugs(db, model, dict(data))
    check_required(model, fields, creating=False)
    for k, v in fields.items():
        setattr(obj, k, v)
    apply_special(db, obj, special)
    db.commit()
    db.refresh(obj)
    return ser(obj)


@router.delete("/{resource}/{item_id}")
def delete_resource(resource: str, item_id: int, db: Session = Depends(get_db)):
    if resource not in RESOURCES:
        raise HTTPException(404, f"Unknown resource: {resource}")
    model, _ = RESOURCES[resource]
    obj = db.get(model, item_id)
    if not obj:
        raise HTTPException(404, "Not found")
    # Soft-delete where the table supports it, so order history stays intact.
    if hasattr(obj, "status"):
        obj.status = "archived"
    elif hasattr(obj, "is_active"):
        obj.is_active = False
    else:
        db.delete(obj)
    db.commit()
    return {"ok": True, "id": item_id}
