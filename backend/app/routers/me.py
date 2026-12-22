"""Part 7 account: profile, dashboard, orders, addresses, wishlist, tickets."""
import secrets

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import serializers as sz
from ..database import get_db
from ..deps import current_customer
from ..models import Address, Customer, District, Order, Product, SupportTicket, Wishlist
from ..schemas import AddressIn, ProfileIn, TicketIn, WishlistIn
from ..security import hash_password, verify_password
from .auth import norm_phone

router = APIRouter(prefix="/me", tags=["me"])


@router.get("")
def me(user: Customer = Depends(current_customer)):
    return {"customer": sz.customer(user), **sz.customer(user)}


@router.patch("")
def update_me(data: ProfileIn, db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    if data.full_name:
        user.full_name = data.full_name
    if data.email:
        user.email = data.email.strip().lower()
    if data.phone:
        user.phone = norm_phone(data.phone)
    if data.password:
        if len(data.password) < 8:
            raise HTTPException(400, "Use a password of at least 8 characters.")
        if user.password_hash and not verify_password(data.current_password or "", user.password_hash):
            raise HTTPException(400, "Current password is wrong")
        user.password_hash = hash_password(data.password)
    db.commit()
    return {"customer": sz.customer(user), **sz.customer(user)}


def my_orders(db, user):
    return list(db.scalars(select(Order).where(Order.customer_id == user.id)
                           .order_by(Order.placed_at.desc())))


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    orders = my_orders(db, user)
    wishlist = list(db.scalars(select(Wishlist).where(Wishlist.customer_id == user.id)))
    tickets = list(db.scalars(select(SupportTicket).where(SupportTicket.customer_id == user.id)))
    running = [o for o in orders if o.status in ("pending", "confirmed", "processing", "shipped")]
    spent = round(sum(float(o.total) for o in orders if o.status != "cancelled"), 2)
    stats = {"total_orders": len(orders), "total_orders_placed": len(orders),
             "running_orders": len(running), "cart_items": 0,  # cart lives in the browser
             "wishlist_items": len(wishlist), "amount_spent": spent, "total_spent": spent,
             "opened_tickets": len([t for t in tickets if t.status in ("open", "in_progress")]),
             "open_tickets": len([t for t in tickets if t.status in ("open", "in_progress")])}
    return {"customer": sz.customer(user), "stats": stats, **stats,
            "recent_orders": [sz.order(o) for o in orders[:5]]}


@router.get("/orders")
def orders(db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    rows = my_orders(db, user)
    return {"items": [sz.order(o) for o in rows], "orders": [sz.order(o) for o in rows], "total": len(rows)}


@router.get("/orders/{order_number}")
def order_detail(order_number: str, db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    o = db.scalar(select(Order).where(Order.order_number == order_number, Order.customer_id == user.id))
    if not o:
        raise HTTPException(404, "Order not found")
    return sz.order(o)


def addr(a):
    return {"id": a.id, "full_name": a.full_name, "phone": a.phone, "email": a.email,
            "address": a.address_line, "address_line": a.address_line,
            "district": a.district_name, "thana": a.thana_name, "is_default": a.is_default}


@router.get("/addresses")
def addresses(db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    rows = list(db.scalars(select(Address).where(Address.customer_id == user.id)))
    return {"items": [addr(a) for a in rows], "addresses": [addr(a) for a in rows]}


@router.post("/addresses", status_code=201)
def add_address(data: AddressIn, db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    if data.is_default:
        for a in db.scalars(select(Address).where(Address.customer_id == user.id)):
            a.is_default = False
    d = db.scalar(select(District).where(District.name == data.district)) if data.district else None
    a = Address(customer_id=user.id, full_name=data.full_name, phone=data.phone, email=data.email,
                address_line=data.address_line or data.address or "", district_id=d.id if d else None,
                district_name=data.district, thana_name=data.thana, is_default=data.is_default)
    db.add(a)
    db.commit()
    return addr(a)


@router.patch("/addresses/{address_id}")
def update_address(address_id: int, data: AddressIn, db: Session = Depends(get_db),
                   user: Customer = Depends(current_customer)):
    a = db.scalar(select(Address).where(Address.id == address_id, Address.customer_id == user.id))
    if not a:
        raise HTTPException(404, "Address not found")
    if data.is_default:
        for other in db.scalars(select(Address).where(Address.customer_id == user.id, Address.id != a.id)):
            other.is_default = False
    d = db.scalar(select(District).where(District.name == data.district)) if data.district else None
    a.full_name, a.phone, a.email = data.full_name, data.phone, data.email
    a.address_line = data.address_line or data.address or ""
    a.district_id, a.district_name, a.thana_name = (d.id if d else None), data.district, data.thana
    a.is_default = data.is_default
    db.commit()
    return addr(a)


@router.delete("/addresses/{address_id}")
def delete_address(address_id: int, db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    a = db.scalar(select(Address).where(Address.id == address_id, Address.customer_id == user.id))
    if not a:
        raise HTTPException(404, "Address not found")
    db.delete(a)
    db.commit()
    return {"ok": True}


@router.get("/wishlist")
def wishlist(db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    rows = list(db.scalars(select(Wishlist).where(Wishlist.customer_id == user.id)))
    items = [sz.product(w.product) for w in rows if w.product]
    return {"items": items, "wishlist": items, "total": len(items)}


def _add_wish(db, user, slug):
    p = db.scalar(select(Product).where(Product.slug == slug))
    if not p:
        raise HTTPException(404, "Product not found")
    if not db.get(Wishlist, (user.id, p.id)):
        db.add(Wishlist(customer_id=user.id, product_id=p.id))
        db.commit()
    return {"ok": True, "slug": slug, "product": sz.product(p)}


@router.post("/wishlist", status_code=201)
def add_wishlist(data: WishlistIn, db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    return _add_wish(db, user, data.slug or data.product_slug)


@router.post("/wishlist/{slug}", status_code=201)
def add_wishlist_slug(slug: str, db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    return _add_wish(db, user, slug)


@router.delete("/wishlist/{slug}")
def remove_wishlist(slug: str, db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    p = db.scalar(select(Product).where(Product.slug == slug))
    if p and (w := db.get(Wishlist, (user.id, p.id))):
        db.delete(w)
        db.commit()
    return {"ok": True}


def ticket(t):
    return {"id": t.id, "ticket_number": t.ticket_number, "subject": t.subject, "body": t.body,
            "status": t.status, "order_id": t.order_id, "customer_id": t.customer_id,
            "order_number": t.order.order_number if t.order else None,
            "customer_name": t.customer.full_name if t.customer else None,
            "admin_reply": t.admin_reply,
            "replied_at": t.replied_at.isoformat() if t.replied_at else None,
            "created_at": t.created_at.isoformat() if t.created_at else None}


@router.get("/tickets")
def tickets(db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    rows = list(db.scalars(select(SupportTicket).where(SupportTicket.customer_id == user.id)
                           .order_by(SupportTicket.created_at.desc())))
    return {"items": [ticket(t) for t in rows], "tickets": [ticket(t) for t in rows]}


@router.post("/tickets", status_code=201)
def add_ticket(data: TicketIn, db: Session = Depends(get_db), user: Customer = Depends(current_customer)):
    o = db.scalar(select(Order).where(Order.order_number == data.order_number)) if data.order_number else None
    t = SupportTicket(ticket_number=f"NB-T{secrets.randbelow(900000) + 100000}", customer_id=user.id,
                      order_id=o.id if o else None, subject=data.subject, body=data.body)
    db.add(t)
    db.commit()
    return ticket(t)
