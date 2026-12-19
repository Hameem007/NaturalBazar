from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session
from .database import get_db
from .models import Customer
from .security import decode_token

def optional_customer(authorization: str | None = Header(None), db: Session = Depends(get_db)):
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    payload = decode_token(authorization.split(" ", 1)[1].strip())
    if not payload:
        return None
    c = db.get(Customer, int(payload["sub"]))
    return c if c and c.is_active else None

def current_customer(c=Depends(optional_customer)):
    if c is None:
        raise HTTPException(401, "Sign in required")
    return c

def admin_customer(c=Depends(current_customer)):
    if c.role != "admin":
        raise HTTPException(403, "Admin access required")
    return c
