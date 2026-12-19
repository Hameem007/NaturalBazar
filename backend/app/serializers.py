"""API shapes per CONTRACT.md (snake_case, exact catalog keys)."""
from decimal import Decimal

def f(v):
    return None if v is None else float(v)

def product(p, extra=False):
    d = {
        "id": p.id, "sku": p.sku, "slug": p.slug, "title": p.title, "size_label": p.size_label,
        "product_group_slug": p.group.slug if p.group else None,
        "category_slug": p.category.slug if p.category else None,
        "subcategory_slug": p.subcategory.slug if p.subcategory else None,
        "brand_slug": p.brand.slug if p.brand else None,
        "brand_name": p.brand.name if p.brand else None,
        "price": f(p.price), "compare_at_price": f(p.compare_at_price),
        "stock_quantity": p.stock_quantity, "flags": p.flags,
        "description_html": p.description_html, "country_of_origin": p.country_of_origin,
        "video_url": p.video_url, "image_path": p.image_path,
        "gallery": [i.path for i in p.images] or ([p.image_path] if p.image_path else []),
        "rating_average": p.rating_average or 0, "rating_count": p.rating_count or 0,
    }
    if extra:
        d.update({"status": p.status, "sold_count": p.sold_count, "size_sort_order": p.size_sort_order,
                  "sort_order": p.sort_order, "title_bn": p.title_bn,
                  "category_id": p.category_id, "subcategory_id": p.subcategory_id,
                  "brand_id": p.brand_id, "product_group_id": p.product_group_id,
                  "created_at": p.created_at.isoformat() if p.created_at else None})
    return d

def combo(c, extra=False):
    d = {"id": c.id, "sku": c.sku, "slug": c.slug, "title": c.title,
         "category_slug": c.category.slug if c.category else None,
         "price": f(c.price), "compare_at_price": f(c.compare_at_price),
         "image_path": c.image_path, "description_html": c.description_html,
         "items": [{"product_slug": i.product.slug, "title": i.product.title, "quantity": i.quantity}
                   for i in c.items if i.product]}
    if extra:
        d.update({"status": c.status, "sort_order": c.sort_order, "category_id": c.category_id})
    return d

def category(c, children=True):
    d = {"id": c.id, "slug": c.slug, "name": c.name, "name_bn": c.name_bn,
         "parent_slug": c.parent.slug if c.parent else None, "parent_id": c.parent_id,
         "description": c.description, "sort_order": c.sort_order,
         "show_in_nav": c.show_in_nav, "show_in_footer": c.show_in_footer,
         "is_mixed_products_combos": c.is_mixed_products_combos,
         "is_featured_tile": c.is_featured_tile, "tile_label": c.tile_label,
         "nav_label": c.nav_label, "external_url": c.external_url, "image_path": c.image_path,
         "is_active": c.is_active}
    d["children"] = [category(x, children=False) for x in c.children if x.is_active] if children else []
    return d

def brand(b):
    return {"id": b.id, "slug": b.slug, "name": b.name, "logo_path": b.logo_path,
            "description": b.description, "sort_order": b.sort_order, "is_active": b.is_active}

def banner(b):
    return {"id": b.id, "placement": b.placement, "title": b.title, "title_bn": b.title_bn,
            "image_path": b.image_path, "mobile_image_path": b.mobile_image_path,
            "link_url": b.link_url, "sort_order": b.sort_order, "is_active": b.is_active}

def testimonial(t):
    return {"id": t.id, "customer_name": t.customer_name, "location": t.location, "stars": t.stars,
            "quote": t.quote, "avatar_path": t.avatar_path, "sort_order": t.sort_order, "is_active": t.is_active}

def section(s):
    return {"id": s.id, "key": s.key, "section_type": s.section_type, "title": s.title,
            "title_bn": s.title_bn, "heading_align": s.heading_align, "item_limit": s.item_limit,
            "category_slug": s.category.slug if s.category else None, "flag": s.flag,
            "view_all_url": s.view_all_url, "background": s.background, "sort_order": s.sort_order,
            "config": s.config or {}, "is_active": s.is_active}

def page(p):
    return {"id": p.id, "slug": p.slug, "title": p.title, "body_html": p.body_html,
            "meta_title": p.meta_title, "meta_description": p.meta_description,
            "footer_column": p.footer_column, "sort_order": p.sort_order, "is_active": p.is_active}

def coupon(c):
    return {"id": c.id, "code": c.code, "discount_type": c.discount_type,
            "discount_value": f(c.discount_value), "min_subtotal": f(c.min_subtotal),
            "max_discount": f(c.max_discount), "usage_limit": c.usage_limit,
            "used_count": c.used_count, "is_active": c.is_active}

def customer(c):
    return {"id": c.id, "full_name": c.full_name, "email": c.email, "phone": c.phone, "role": c.role}

def review(r):
    return {"id": r.id, "product_slug": r.product.slug if r.product else None,
            "product_title": r.product.title if r.product else None,
            "name": r.reviewer_name or (r.customer.full_name if r.customer else "Customer"),
            "rating": r.rating, "body": r.body, "is_recommended": r.is_recommended, "status": r.status,
            "created_at": r.created_at.isoformat() if r.created_at else None}

def order(o, admin=False):
    pay = o.payments[0] if o.payments else None
    d = {"id": o.id, "order_number": o.order_number, "status": o.status,
         "subtotal": f(o.subtotal), "discount": f(o.discount_total), "discount_total": f(o.discount_total),
         "delivery_charge": f(o.delivery_charge), "total": f(o.total), "notes": o.notes,
         "placed_at": o.placed_at.isoformat() if o.placed_at else None,
         "created_at": o.created_at.isoformat() if o.created_at else None,
         "shipping": {"full_name": o.ship_full_name, "phone": o.ship_phone, "email": o.ship_email,
                      "address": o.ship_address, "district": o.ship_district_name, "thana": o.ship_thana_name},
         "items": [{"type": i.item_type, "slug": i.slug_snapshot, "title": i.title_snapshot,
                    "sku": i.sku_snapshot, "image_path": i.image_path_snapshot,
                    "unit_price": f(i.unit_price), "price": f(i.unit_price), "quantity": i.quantity,
                    "line_total": round(float(i.unit_price) * i.quantity, 2)} for i in o.items],
         "payment": None if not pay else {
             "method": pay.method, "advance_plan": pay.advance_plan, "status": pay.status,
             "amount_due": f(pay.amount_due), "amount_paid": f(pay.amount_paid),
             "amount_remaining": round(float(o.total) - float(pay.amount_paid or 0), 2),
             "gateway": pay.gateway, "trxid": pay.gateway_reference,
             "payer_phone": pay.payer_phone, "message": pay.instructions, "instructions": pay.instructions}}
    if admin:
        d["customer_id"] = o.customer_id
    return d

def columns(obj):
    out = {}
    for c in obj.__table__.columns:
        v = getattr(obj, c.name)
        out[c.name] = float(v) if isinstance(v, Decimal) else (v.isoformat() if hasattr(v, "isoformat") else v)
    return out
