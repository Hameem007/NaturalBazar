"""SQLAlchemy models: every table from part-1-foundation/schema.sql, adapted to
run on both SQLite (default) and PostgreSQL, plus `settings` and `otp_codes`.

Adaptations vs schema.sql: JSON instead of JSONB, String instead of CITEXT/UUID
(cart id), emails lower-cased in the app, updated_at handled in Python, checks
that need app context (max 3 review images, advance-plan rules) enforced in routers.
Sizes are separate products linked by product_group (Option C) — no variation table.
"""
from datetime import datetime, timezone

from sqlalchemy import (JSON, Boolean, DateTime, Float, ForeignKey, Integer,
                        Numeric, String, Text, UniqueConstraint)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class TS:
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)


M = Numeric(12, 2)  # money, BDT


class Category(Base, TS):
    __tablename__ = "categories"
    id: Mapped[int] = mapped_column(primary_key=True)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id"))
    slug: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    name_bn: Mapped[str | None] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    image_path: Mapped[str | None] = mapped_column(String(400))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    show_in_nav: Mapped[bool] = mapped_column(Boolean, default=True)
    show_in_footer: Mapped[bool] = mapped_column(Boolean, default=False)
    is_mixed_products_combos: Mapped[bool] = mapped_column(Boolean, default=False)
    is_featured_tile: Mapped[bool] = mapped_column(Boolean, default=False)
    tile_label: Mapped[str | None] = mapped_column(String(200))
    nav_label: Mapped[str | None] = mapped_column(String(200))
    external_url: Mapped[str | None] = mapped_column(String(400))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    parent = relationship("Category", remote_side=[id], back_populates="children")
    children = relationship("Category", back_populates="parent", order_by="Category.sort_order")


class Brand(Base, TS):
    __tablename__ = "brands"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200), unique=True)
    logo_path: Mapped[str | None] = mapped_column(String(400))
    description: Mapped[str | None] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class ProductGroup(Base, TS):
    __tablename__ = "product_groups"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(160), unique=True)
    name: Mapped[str] = mapped_column(String(200))


class Product(Base, TS):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    product_group_id: Mapped[int | None] = mapped_column(ForeignKey("product_groups.id"))
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), index=True)
    subcategory_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id"))
    brand_id: Mapped[int | None] = mapped_column(ForeignKey("brands.id"))
    sku: Mapped[str] = mapped_column(String(60), unique=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(300))
    title_bn: Mapped[str | None] = mapped_column(String(300))
    size_label: Mapped[str | None] = mapped_column(String(60))
    size_sort_order: Mapped[int] = mapped_column(Integer, default=0)
    price = mapped_column(M, nullable=False)
    compare_at_price = mapped_column(M)
    stock_quantity: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default="active")  # draft|active|archived
    description_html: Mapped[str | None] = mapped_column(Text)
    country_of_origin: Mapped[str | None] = mapped_column(String(120))
    video_url: Mapped[str | None] = mapped_column(String(500))
    image_path: Mapped[str | None] = mapped_column(String(400))
    rating_average: Mapped[float] = mapped_column(Float, default=0)
    rating_count: Mapped[int] = mapped_column(Integer, default=0)
    sold_count: Mapped[int] = mapped_column(Integer, default=0)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    group = relationship("ProductGroup")
    category = relationship("Category", foreign_keys=[category_id])
    subcategory = relationship("Category", foreign_keys=[subcategory_id])
    brand = relationship("Brand")
    flag_rows = relationship("ProductFlag", cascade="all, delete-orphan")
    images = relationship("ProductImage", cascade="all, delete-orphan", order_by="ProductImage.sort_order")

    @property
    def flags(self):
        return [f.flag for f in self.flag_rows]


FLAGS = ["best_selling", "new_arrival", "free_delivery", "offered_items",
         "pre_order", "trending_items", "organic_certified"]


class ProductFlag(Base):
    __tablename__ = "product_flags"
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)
    flag: Mapped[str] = mapped_column(String(40), primary_key=True)


class ProductImage(Base):
    __tablename__ = "product_images"
    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), index=True)
    path: Mapped[str] = mapped_column(String(400))
    alt_text: Mapped[str | None] = mapped_column(String(300))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class ProductRelation(Base):
    __tablename__ = "product_relations"
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)
    related_product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)
    relation: Mapped[str] = mapped_column(String(40), primary_key=True)  # frequently_bought_together|related
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class Combo(Base, TS):
    __tablename__ = "combos"
    id: Mapped[int] = mapped_column(primary_key=True)
    category_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id"))
    sku: Mapped[str] = mapped_column(String(60), unique=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(300))
    title_bn: Mapped[str | None] = mapped_column(String(300))
    price = mapped_column(M, nullable=False)
    compare_at_price = mapped_column(M)
    image_path: Mapped[str | None] = mapped_column(String(400))
    description_html: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="active")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    category = relationship("Category")
    items = relationship("ComboItem", cascade="all, delete-orphan", order_by="ComboItem.sort_order")


class ComboItem(Base):
    __tablename__ = "combo_items"
    combo_id: Mapped[int] = mapped_column(ForeignKey("combos.id", ondelete="CASCADE"), primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), primary_key=True)
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    product = relationship("Product")


class Customer(Base, TS):
    __tablename__ = "customers"
    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(String(200), unique=True)  # stored lower-cased
    phone: Mapped[str | None] = mapped_column(String(20), unique=True)
    password_hash: Mapped[str | None] = mapped_column(String(300))
    google_id: Mapped[str | None] = mapped_column(String(200), unique=True)
    avatar_path: Mapped[str | None] = mapped_column(String(400))
    role: Mapped[str] = mapped_column(String(20), default="customer")  # customer|admin
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime)


class District(Base):
    __tablename__ = "districts"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    name_bn: Mapped[str | None] = mapped_column(String(120))
    delivery_charge = mapped_column(M, default=70)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    thanas = relationship("Thana", cascade="all, delete-orphan", order_by="Thana.name")


class Thana(Base):
    __tablename__ = "thanas"
    __table_args__ = (UniqueConstraint("district_id", "name"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    district_id: Mapped[int] = mapped_column(ForeignKey("districts.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    name_bn: Mapped[str | None] = mapped_column(String(120))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class Address(Base, TS):
    __tablename__ = "addresses"
    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), index=True)
    full_name: Mapped[str] = mapped_column(String(200))
    phone: Mapped[str] = mapped_column(String(20))
    email: Mapped[str | None] = mapped_column(String(200))
    address_line: Mapped[str] = mapped_column(Text)
    district_id: Mapped[int | None] = mapped_column(ForeignKey("districts.id"))
    thana_id: Mapped[int | None] = mapped_column(ForeignKey("thanas.id"))
    district_name: Mapped[str | None] = mapped_column(String(120))  # snapshot, checkout sends names
    thana_name: Mapped[str | None] = mapped_column(String(120))
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)


class Cart(Base, TS):
    __tablename__ = "carts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)  # uuid4 string
    customer_id: Mapped[int | None] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"))
    session_key: Mapped[str | None] = mapped_column(String(200), unique=True)
    items = relationship("CartItem", cascade="all, delete-orphan")


class CartItem(Base, TS):
    __tablename__ = "cart_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    cart_id: Mapped[str] = mapped_column(ForeignKey("carts.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"))
    combo_id: Mapped[int | None] = mapped_column(ForeignKey("combos.id", ondelete="CASCADE"))
    quantity: Mapped[int] = mapped_column(Integer, default=1)


class Coupon(Base, TS):
    __tablename__ = "coupons"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(60), unique=True)
    discount_type: Mapped[str] = mapped_column(String(20))  # percent|fixed|free_delivery
    discount_value = mapped_column(M, default=0)
    min_subtotal = mapped_column(M, default=0)
    max_discount = mapped_column(M)
    usage_limit: Mapped[int | None] = mapped_column(Integer)
    used_count: Mapped[int] = mapped_column(Integer, default=0)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "returned", "cancelled"]


class Order(Base, TS):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_number: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    customer_id: Mapped[int | None] = mapped_column(ForeignKey("customers.id"), index=True)
    ship_full_name: Mapped[str] = mapped_column(String(200))
    ship_phone: Mapped[str] = mapped_column(String(20))
    ship_email: Mapped[str | None] = mapped_column(String(200))
    ship_address: Mapped[str] = mapped_column(Text)
    ship_district_id: Mapped[int | None] = mapped_column(ForeignKey("districts.id"))
    ship_thana_id: Mapped[int | None] = mapped_column(ForeignKey("thanas.id"))
    ship_district_name: Mapped[str | None] = mapped_column(String(120))
    ship_thana_name: Mapped[str | None] = mapped_column(String(120))
    billing_same_as_shipping: Mapped[bool] = mapped_column(Boolean, default=True)
    coupon_id: Mapped[int | None] = mapped_column(ForeignKey("coupons.id"))
    subtotal = mapped_column(M, nullable=False)
    discount_total = mapped_column(M, default=0)
    delivery_charge = mapped_column(M, default=70)
    total = mapped_column(M, nullable=False)
    notes: Mapped[str | None] = mapped_column(String(90))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    placed_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    items = relationship("OrderItem", cascade="all, delete-orphan")
    payments = relationship("Payment", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id"))
    combo_id: Mapped[int | None] = mapped_column(ForeignKey("combos.id"))
    item_type: Mapped[str] = mapped_column(String(20))
    title_snapshot: Mapped[str] = mapped_column(String(300))
    sku_snapshot: Mapped[str | None] = mapped_column(String(60))
    slug_snapshot: Mapped[str | None] = mapped_column(String(200))
    image_path_snapshot: Mapped[str | None] = mapped_column(String(400))
    unit_price = mapped_column(M, nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, default=1)


class Payment(Base, TS):
    __tablename__ = "payments"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    method: Mapped[str] = mapped_column(String(20))  # cod|online|bkash
    advance_plan: Mapped[int | None] = mapped_column(Integer)  # 50|75|100; null for COD
    amount_due = mapped_column(M, nullable=False)   # advance amount (or full total for COD)
    amount_paid = mapped_column(M, default=0)
    status: Mapped[str] = mapped_column(String(30), default="pending")
    gateway: Mapped[str | None] = mapped_column(String(60))
    gateway_reference: Mapped[str | None] = mapped_column(String(200))  # bKash TrxID etc.
    payer_phone: Mapped[str | None] = mapped_column(String(20))
    instructions: Mapped[str | None] = mapped_column(Text)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime)


class Review(Base, TS):
    __tablename__ = "reviews"
    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), index=True)
    customer_id: Mapped[int | None] = mapped_column(ForeignKey("customers.id"))
    order_id: Mapped[int | None] = mapped_column(ForeignKey("orders.id"))
    reviewer_name: Mapped[str | None] = mapped_column(String(200))
    rating: Mapped[int] = mapped_column(Integer)
    body: Mapped[str | None] = mapped_column(Text)
    is_recommended: Mapped[bool | None] = mapped_column(Boolean)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    product = relationship("Product")
    customer = relationship("Customer")


class ReviewImage(Base):
    __tablename__ = "review_images"
    id: Mapped[int] = mapped_column(primary_key=True)
    review_id: Mapped[int] = mapped_column(ForeignKey("reviews.id", ondelete="CASCADE"))
    path: Mapped[str] = mapped_column(String(400))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)  # 0..2, max 3


class Wishlist(Base):
    __tablename__ = "wishlists"
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    product = relationship("Product")


class HomeSection(Base, TS):
    __tablename__ = "home_sections"
    id: Mapped[int] = mapped_column(primary_key=True)
    key: Mapped[str] = mapped_column(String(80), unique=True)
    section_type: Mapped[str] = mapped_column(String(40))
    title: Mapped[str | None] = mapped_column(String(200))
    title_bn: Mapped[str | None] = mapped_column(String(200))
    heading_align: Mapped[str] = mapped_column(String(10), default="left")
    category_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id"))
    flag: Mapped[str | None] = mapped_column(String(40))
    item_limit: Mapped[int] = mapped_column(Integer, default=10)
    view_all_url: Mapped[str | None] = mapped_column(String(300))
    background: Mapped[str | None] = mapped_column(String(60))
    config = mapped_column(JSON, default=dict)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    category = relationship("Category")


class HomeSectionItem(Base):
    __tablename__ = "home_section_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    section_id: Mapped[int] = mapped_column(ForeignKey("home_sections.id", ondelete="CASCADE"))
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"))
    combo_id: Mapped[int | None] = mapped_column(ForeignKey("combos.id", ondelete="CASCADE"))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class Banner(Base, TS):
    __tablename__ = "banners"
    id: Mapped[int] = mapped_column(primary_key=True)
    placement: Mapped[str] = mapped_column(String(40))
    title: Mapped[str | None] = mapped_column(String(200))
    title_bn: Mapped[str | None] = mapped_column(String(300))
    image_path: Mapped[str] = mapped_column(String(400))
    mobile_image_path: Mapped[str | None] = mapped_column(String(400))
    link_url: Mapped[str | None] = mapped_column(String(400))
    category_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id"))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class Testimonial(Base, TS):
    __tablename__ = "testimonials"
    id: Mapped[int] = mapped_column(primary_key=True)
    customer_name: Mapped[str] = mapped_column(String(200))
    location: Mapped[str | None] = mapped_column(String(120))
    quote: Mapped[str] = mapped_column(Text)
    stars: Mapped[int] = mapped_column(Integer, default=5)
    avatar_path: Mapped[str | None] = mapped_column(String(400))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class Page(Base, TS):
    __tablename__ = "pages"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(160), unique=True)
    title: Mapped[str] = mapped_column(String(200))
    body_html: Mapped[str | None] = mapped_column(Text)
    meta_title: Mapped[str | None] = mapped_column(String(300))
    meta_description: Mapped[str | None] = mapped_column(Text)
    footer_column: Mapped[str | None] = mapped_column(String(40))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class SupportTicket(Base, TS):
    __tablename__ = "support_tickets"
    id: Mapped[int] = mapped_column(primary_key=True)
    ticket_number: Mapped[str] = mapped_column(String(40), unique=True)
    customer_id: Mapped[int | None] = mapped_column(ForeignKey("customers.id"), index=True)
    order_id: Mapped[int | None] = mapped_column(ForeignKey("orders.id"))
    subject: Mapped[str] = mapped_column(String(300))
    body: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="open")
    admin_reply: Mapped[str | None] = mapped_column(Text)
    replied_at: Mapped[datetime | None] = mapped_column(DateTime)
    customer = relationship("Customer")
    order = relationship("Order")


class Setting(Base):
    """Admin-editable key/value settings. value is JSON-encoded text so booleans,
    numbers and strings round-trip. is_secret values are never sent to the public
    API and are masked in the admin API."""
    __tablename__ = "settings"
    id: Mapped[int] = mapped_column(primary_key=True)
    key: Mapped[str] = mapped_column(String(160), unique=True, index=True)  # e.g. otp.provider
    value: Mapped[str | None] = mapped_column(Text)
    group: Mapped[str] = mapped_column(String(60), index=True)
    is_secret: Mapped[bool] = mapped_column(Boolean, default=False)
    label: Mapped[str | None] = mapped_column(String(200))
    type: Mapped[str] = mapped_column(String(20), default="string")  # string|password|boolean|number|select|text
    help_text: Mapped[str | None] = mapped_column(Text)
    options = mapped_column(JSON, default=None)  # for type=select
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)


class OtpCode(Base):
    __tablename__ = "otp_codes"
    id: Mapped[int] = mapped_column(primary_key=True)
    phone: Mapped[str] = mapped_column(String(20), index=True)
    code_hash: Mapped[str] = mapped_column(String(80))  # never store the code itself
    provider: Mapped[str] = mapped_column(String(40), default="demo")
    purpose: Mapped[str] = mapped_column(String(40), default="login")
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
