from typing import Any
from pydantic import BaseModel, Field

class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    body: str | None = None
    name: str | None = None
    is_recommended: bool | None = None

class CouponIn(BaseModel):
    code: str
    subtotal: float = 0

class OrderItemIn(BaseModel):
    type: str = "product"
    slug: str
    quantity: int = Field(default=1, ge=1, le=99)

class ShippingIn(BaseModel):
    full_name: str
    phone: str
    email: str | None = None
    address: str
    district: str | None = None
    thana: str | None = None

class PaymentIn(BaseModel):
    method: str = "cod"
    advance_plan: int | None = None
    trxid: str | None = None
    payer_phone: str | None = None

class OrderIn(BaseModel):
    items: list[OrderItemIn]
    shipping: ShippingIn
    payment: PaymentIn = PaymentIn()
    coupon_code: str | None = None
    notes: str | None = Field(default=None, max_length=90)

class RegisterIn(BaseModel):
    full_name: str
    email: str | None = None
    phone: str | None = None
    password: str = Field(min_length=8)  # matches the register form's rule

class LoginIn(BaseModel):
    identifier: str
    password: str

class OtpRequestIn(BaseModel):
    phone: str

class OtpVerifyIn(BaseModel):
    phone: str
    code: str
    full_name: str | None = None

class ProfileIn(BaseModel):
    full_name: str | None = None
    email: str | None = None
    phone: str | None = None
    password: str | None = None
    current_password: str | None = None

class AddressIn(BaseModel):
    full_name: str
    phone: str
    email: str | None = None
    address: str | None = None
    address_line: str | None = None
    district: str | None = None
    thana: str | None = None
    is_default: bool = False

class TicketIn(BaseModel):
    subject: str
    body: str | None = None
    order_number: str | None = None

class WishlistIn(BaseModel):
    slug: str | None = None
    product_slug: str | None = None

class SettingsIn(BaseModel):
    values: dict[str, Any]
