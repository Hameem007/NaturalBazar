"""Seed the database:  python -m app.seed

Source of truth is frontend/src/data/seed.json (SEED_PATH overrides).
Idempotent-ish and safe to re-run: catalog rows are upserted by slug/code,
existing stock levels, settings the owner edited, and existing user passwords
are left alone. Demo reviews are only added when there are none.
"""
import os
import json
import sys
from pathlib import Path

from sqlalchemy import select

from . import config, models  # noqa: F401
from .database import Base, SessionLocal, engine
from .models import (Banner, Brand, Category, Combo, ComboItem, Coupon, Customer,
                     District, HomeSection, Page, Product, ProductFlag, ProductGroup,
                     ProductImage, Review, Testimonial, Thana)
from .page_content import PAGES
from .security import hash_password
from .settings_service import seed_settings

DEMO_REVIEWS = [
    ("Farhana Ahmed", 5, "Tastes like the real thing, and the seal was intact. Ordering again."),
    ("Tanvir Hasan", 5, "Good pack, quick delivery, no leakage at all."),
    ("Sharmin Akter", 4, "Happy with the quality. Wish the larger pack came back in stock sooner."),
    ("Imran Chowdhury", 5, "My mother approved, which is the hardest test in our house."),
    ("Nusrat Jahan", 4, "Fresh smell, clean packaging. Delivery took three days outside Dhaka."),
]


def upsert(db, model, key, value, fields, keep=()):
    row = db.scalar(select(model).where(getattr(model, key) == value))
    if row is None:
        row = model(**{key: value}, **fields)
        db.add(row)
        db.flush()
    else:
        for k, v in fields.items():
            if k not in keep:
                setattr(row, k, v)
    return row


def seed(db):
    path = Path(config.SEED_PATH)
    if not path.exists():
        sys.exit(f"Seed file not found: {path}\nSet SEED_PATH to frontend/src/data/seed.json")
    d = json.loads(path.read_text(encoding="utf-8"))

    cats = {}
    for c in d["categories"]:  # parents first in the file, but do two passes to be safe
        cats[c["slug"]] = upsert(db, Category, "slug", c["slug"], {
            k: c.get(k) for k in ("name", "sort_order", "show_in_nav", "show_in_footer",
                                  "is_mixed_products_combos", "is_featured_tile", "tile_label",
                                  "nav_label", "image_path")})
    for c in d["categories"]:
        if c.get("parent_slug"):
            cats[c["slug"]].parent_id = cats[c["parent_slug"]].id

    brands = {b["slug"]: upsert(db, Brand, "slug", b["slug"],
                                {k: b.get(k) for k in ("name", "logo_path", "description", "sort_order")})
              for b in d["brands"]}
    groups = {g["slug"]: upsert(db, ProductGroup, "slug", g["slug"], {"name": g["name"]})
              for g in d["product_groups"]}

    products = {}
    for i, p in enumerate(d["products"]):
        row = upsert(db, Product, "slug", p["slug"], {
            "sku": p["sku"], "title": p["title"], "size_label": p.get("size_label"),
            "size_sort_order": p.get("size_sort_order", 0), "price": p["price"],
            "compare_at_price": p.get("compare_at_price"), "stock_quantity": p.get("stock_quantity", 0),
            "status": p.get("status", "active"), "description_html": p.get("description_html"),
            "country_of_origin": p.get("country_of_origin"), "video_url": p.get("video_url"),
            "image_path": p.get("image_path"), "sort_order": i + 1,
            "category_id": cats[p["category_slug"]].id,
            "subcategory_id": cats[p["subcategory_slug"]].id if p.get("subcategory_slug") in cats else None,
            "brand_id": brands[p["brand_slug"]].id if p.get("brand_slug") in brands else None,
            "product_group_id": groups[p["product_group_slug"]].id if p.get("product_group_slug") in groups else None,
            "sold_count": 400 - i * 3 if "best_selling" in p.get("flags", []) else 120 - i,
        }, keep=("stock_quantity", "sold_count", "status"))
        row.flag_rows = [ProductFlag(flag=f) for f in p.get("flags", [])]
        row.images = [ProductImage(path=x, sort_order=n, is_primary=n == 0)
                      for n, x in enumerate(p.get("gallery") or [p["image_path"]])]
        products[p["slug"]] = row
    db.flush()

    for c in d["combos"]:
        row = upsert(db, Combo, "slug", c["slug"], {
            "sku": c["sku"], "title": c["title"], "price": c["price"],
            "compare_at_price": c.get("compare_at_price"), "image_path": c.get("image_path"),
            "description_html": c.get("description_html"), "status": c.get("status", "active"),
            "sort_order": c.get("sort_order", 0),
            "category_id": cats[c["category_slug"]].id if c.get("category_slug") in cats else None},
            keep=("status",))
        row.items = [ComboItem(product_id=products[it["product_slug"]].id, quantity=it.get("quantity", 1),
                               sort_order=it.get("sort_order", n + 1))
                     for n, it in enumerate(c.get("items", [])) if it["product_slug"] in products]

    for s in d["home_sections"]:
        upsert(db, HomeSection, "key", s["key"], {
            "section_type": s["section_type"], "title": s.get("title"),
            "heading_align": s.get("heading_align", "left"), "item_limit": s.get("item_limit", 10),
            "flag": s.get("flag"), "view_all_url": s.get("view_all_url"), "background": s.get("background"),
            "sort_order": s.get("sort_order", 0), "config": s.get("config") or {},
            "category_id": cats[s["category_slug"]].id if s.get("category_slug") in cats else None})

    for b in d["banners"]:
        existing = db.scalar(select(Banner).where(Banner.image_path == b["image_path"],
                                                  Banner.placement == b["placement"]))
        if not existing:
            db.add(Banner(**{k: b.get(k) for k in ("placement", "title", "title_bn", "image_path",
                                                   "link_url", "sort_order")}))
    for t in d["testimonials"]:
        if not db.scalar(select(Testimonial).where(Testimonial.customer_name == t["customer_name"])):
            db.add(Testimonial(**{k: t.get(k) for k in ("customer_name", "location", "stars", "quote",
                                                        "avatar_path", "sort_order")}))
    for dist in d["districts"]:
        row = upsert(db, District, "name", dist["name"],
                     {"delivery_charge": dist.get("delivery_charge", 70), "sort_order": dist.get("sort_order", 0)},
                     keep=("delivery_charge",))
        have = {t.name for t in row.thanas}
        for name in dist.get("thanas", []):
            if name not in have:
                db.add(Thana(district_id=row.id, name=name))
    for i, p in enumerate(d["pages"]):
        upsert(db, Page, "slug", p["slug"], {
            "title": p["title"], "footer_column": p.get("footer_column"), "sort_order": i + 1,
            "body_html": p.get("body_html") or PAGES.get(p["slug"], f"<p>{p['title']}</p>"),
            "meta_title": f"{p['title']} | Natural Bazar",
            "meta_description": f"{p['title']} - Natural Bazar, natural food delivered across Bangladesh."},
            keep=("body_html",))
    for c in d["coupons"]:
        upsert(db, Coupon, "code", c["code"], {
            "discount_type": c["discount_type"], "discount_value": c.get("discount_value", 0),
            "min_subtotal": c.get("min_subtotal", 0), "max_discount": c.get("max_discount")})

    added_settings = seed_settings(db)

    for name, email, phone, password, role in [
            ("Store Admin", "admin@naturalbazar.demo", "+8801700000001", os.getenv("ADMIN_PASSWORD", "Admin1234!"), "admin"),
            ("Demo Customer", "customer@naturalbazar.demo", "+8801700000002", os.getenv("DEMO_CUSTOMER_PASSWORD", "Customer1234!"), "customer")]:
        if not db.scalar(select(Customer).where(Customer.email == email)):
            db.add(Customer(full_name=name, email=email, phone=phone, role=role,
                            password_hash=hash_password(password)))

    if not db.scalar(select(Review)):
        featured = [p for p in products.values() if "best_selling" in p.flags][:12] or list(products.values())[:12]
        for n, p in enumerate(featured):
            rows = []
            for k in range(3):
                name, rating, body = DEMO_REVIEWS[(n + k) % len(DEMO_REVIEWS)]
                rows.append(Review(product_id=p.id, reviewer_name=name, rating=rating, body=body,
                                   is_recommended=rating >= 4, status="approved"))
            db.add_all(rows)
            p.rating_count = len(rows)
            p.rating_average = round(sum(r.rating for r in rows) / len(rows), 2)
    db.commit()
    return {k: len(d[k]) for k in ("categories", "brands", "products", "combos", "districts",
                                   "pages", "coupons", "banners", "testimonials", "home_sections")} | \
           {"settings_added": added_settings}


if __name__ == "__main__":
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        print("Seeded:", seed(db))
    if not os.getenv("ADMIN_PASSWORD"):
        print("Demo admin:    admin@naturalbazar.demo / Admin1234!   (change immediately)")
        print("Demo customer: customer@naturalbazar.demo / Customer1234!")
