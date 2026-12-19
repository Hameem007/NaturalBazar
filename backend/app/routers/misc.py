from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, text
from sqlalchemy.orm import Session
from .. import serializers as sz
from ..database import db_kind, get_db
from ..models import Page
from ..settings_service import public_settings

router = APIRouter(tags=["misc"])

@router.get("/health")
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"ok": True, "db": db_kind(), "parts": [1, 2, 3, 4, 5, 6, 7, 8], "service": "natural-bazar"}

@router.get("/settings/public")
def settings_public(db: Session = Depends(get_db)):
    return public_settings(db)

@router.get("/pages")
def pages(db: Session = Depends(get_db)):
    return {"items": [sz.page(p) for p in db.scalars(
        select(Page).where(Page.is_active.is_(True)).order_by(Page.sort_order))]}

@router.get("/pages/{slug}")
def page(slug: str, db: Session = Depends(get_db)):
    p = db.scalar(select(Page).where(Page.slug == slug, Page.is_active.is_(True)))
    if not p:
        raise HTTPException(404, "Page not found")
    return sz.page(p)

@router.post("/payments/online/ipn")
def online_ipn():
    """Seam for SSLCommerz IPN / Stripe webhook once keys are configured."""
    return {"ok": True, "message": "IPN handler is a stub until a gateway is configured in Admin > Settings."}
