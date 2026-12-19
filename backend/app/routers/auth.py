"""Part 7 auth: password, phone OTP (demo by default), Google (settings-ready)."""
import re
import secrets
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .. import config
from .. import serializers as sz
from ..database import get_db
from ..models import Customer, OtpCode
from ..providers import ProviderNotConfigured, send_otp
from ..schemas import LoginIn, OtpRequestIn, OtpVerifyIn, RegisterIn
from ..security import create_token, hash_code, hash_password, verify_password
from ..settings_service import all_settings

router = APIRouter(prefix="/auth", tags=["auth"])


def norm_phone(p: str | None) -> str | None:
    if not p:
        return None
    d = re.sub(r"[^\d+]", "", p.strip())
    if d.startswith("+"):
        return d
    if d.startswith("880"):
        return "+" + d
    if d.startswith("0"):
        return "+88" + d
    if d.startswith("1"):
        return "+880" + d
    return d


def success(c):
    return {"token": create_token(c), "customer": sz.customer(c)}


@router.post("/register", status_code=201)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower() if data.email else None
    phone = norm_phone(data.phone)
    if not email and not phone:
        raise HTTPException(400, "Give an email or a phone number")
    if db.scalar(select(Customer).where(or_(Customer.email == email if email else False,
                                            Customer.phone == phone if phone else False))):
        raise HTTPException(409, "An account with this email or phone already exists")
    c = Customer(full_name=data.full_name, email=email, phone=phone,
                 password_hash=hash_password(data.password))
    db.add(c)
    db.commit()
    return success(c)


@router.post("/login")
def login(data: LoginIn, db: Session = Depends(get_db)):
    ident = data.identifier.strip()
    c = db.scalar(select(Customer).where(or_(Customer.email == ident.lower(),
                                             Customer.phone == norm_phone(ident))))
    if not c or not verify_password(data.password, c.password_hash):
        raise HTTPException(401, "Wrong email/phone or password")
    c.last_login_at = datetime.utcnow()
    db.commit()
    return success(c)


@router.post("/otp/request")
def otp_request(data: OtpRequestIn, db: Session = Depends(get_db)):
    cfg = all_settings(db)
    if not cfg.get("otp.enabled", True):
        raise HTTPException(400, "OTP login is switched off in store settings")
    phone = norm_phone(data.phone)
    length = int(cfg.get("otp.length", 6) or 6)
    code = "".join(secrets.choice("0123456789") for _ in range(length))
    db.add(OtpCode(phone=phone, code_hash=hash_code(code), provider=cfg.get("otp.provider", "demo"),
                   expires_at=datetime.utcnow() + timedelta(minutes=int(cfg.get("otp.expiry_minutes", 5) or 5))))
    db.commit()
    try:
        result = send_otp(cfg, phone, code)
    except ProviderNotConfigured as e:
        raise HTTPException(503, str(e))
    out = {"sent": True, "provider": result["provider"], "phone": phone,
           "expires_in_minutes": cfg.get("otp.expiry_minutes", 5)}
    if result["provider"] == "demo" and config.DEBUG:
        out["dev_code"] = code  # demo only: never with a real provider or DEBUG=false
        out["message"] = "Demo OTP: no SMS was sent. Use dev_code."
    return out


@router.post("/otp/verify")
def otp_verify(data: OtpVerifyIn, db: Session = Depends(get_db)):
    cfg = all_settings(db)
    phone = norm_phone(data.phone)
    row = db.scalar(select(OtpCode).where(OtpCode.phone == phone, OtpCode.consumed_at.is_(None))
                    .order_by(OtpCode.id.desc()))
    if not row or row.expires_at < datetime.utcnow():
        raise HTTPException(400, "Code expired - request a new one")
    if row.attempts >= int(cfg.get("otp.max_attempts", 5) or 5):
        raise HTTPException(429, "Too many attempts - request a new code")
    row.attempts += 1
    if row.code_hash != hash_code(data.code.strip()):
        db.commit()
        raise HTTPException(400, "Wrong code")
    row.consumed_at = datetime.utcnow()
    c = db.scalar(select(Customer).where(Customer.phone == phone))
    if not c:
        c = Customer(full_name=data.full_name or "Customer", phone=phone)
        db.add(c)
        db.flush()
    c.last_login_at = datetime.utcnow()
    db.commit()
    return success(c)


@router.get("/google")
def google(db: Session = Depends(get_db)):
    cfg = all_settings(db)
    configured = bool(cfg.get("auth.google_enabled") and cfg.get("auth.google_client_id")
                      and cfg.get("auth.google_client_secret"))
    return {"configured": configured,
            "message": "Google client ID/secret are saved; the OAuth redirect still needs wiring in app/routers/auth.py."
            if configured else
            "Google sign-in is not configured. Add the client ID and secret in Admin > Settings > Auth and switch it on."}
