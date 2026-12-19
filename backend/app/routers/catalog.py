"""Parts 2-5 read API: home, categories, collections, search, products,
combos, brands, districts, reviews."""
import math

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .. import serializers as sz
from ..database import get_db
from ..deps import optional_customer
from ..models import (Banner, Brand, Category, Combo, District, HomeSection,
                      Product, ProductFlag, ProductRelation, Review, Testimonial)
from ..schemas import ReviewIn
from ..settings_service import get as setting

router = APIRouter(tags=["catalog"])


def active_products(db):
    return list(db.scalars(select(Product).where(Product.status == "active")
                           .order_by(Product.sort_order, Product.id)))


def active_combos(db):
    return list(db.scalars(select(Combo).where(Combo.status == "active")
                           .order_by(Combo.sort_order, Combo.id)))


def discounted(x):
    return x.compare_at_price is not None and float(x.compare_at_price) > float(x.price)


def sort_items(items, sort):
    """items: list of ('product'|'combo', obj)"""
    key = {
        "latest": lambda t: -t[1].id,
        "oldest": lambda t: t[1].id,
        "price_asc": lambda t: float(t[1].price),
        "price_desc": lambda t: -float(t[1].price),
        "offered": lambda t: (0 if discounted(t[1]) else 1,
                              -(float(t[1].compare_at_price) - float(t[1].price)) if discounted(t[1]) else 0),
        "best_selling": lambda t: -(getattr(t[1], "sold_count", 0) or 0),
    }.get(sort)
    if key:
        return sorted(items, key=key)
    # default: interleave products and combos by sort_order, so mixed
    # collections (Offer Zone, Gurr) show combos on page 1, not at the end
    return sorted(items, key=lambda t: (t[1].sort_order or 0, t[0], t[1].id))


def render(items):
    return [{"type": t, **(sz.product(o) if t == "product" else sz.combo(o))} for t, o in items]


def facets(products, combos, cat=None):
    prices = [float(x.price) for x in products + combos]
    brands, flags, subs = {}, {}, {}
    for p in products:
        if p.brand:
            brands[p.brand.slug] = {"slug": p.brand.slug, "name": p.brand.name,
                                    "count": brands.get(p.brand.slug, {}).get("count", 0) + 1}
        for fl in p.flags:
            flags[fl] = {"slug": fl, "flag": fl, "name": fl.replace("_", " ").title(),
                         "count": flags.get(fl, {}).get("count", 0) + 1}
        if p.subcategory:
            s = p.subcategory.slug
            subs[s] = {"slug": s, "name": p.subcategory.name, "count": subs.get(s, {}).get("count", 0) + 1}
    if cat is not None:  # keep empty subcategories visible in the sidebar
        for ch in cat.children:
            subs.setdefault(ch.slug, {"slug": ch.slug, "name": ch.name, "count": 0})
    return {"price": {"min": min(prices) if prices else 0, "max": max(prices) if prices else 0},
            "brands": sorted(brands.values(), key=lambda x: x["name"]),
            "flags": sorted(flags.values(), key=lambda x: x["slug"]),
            "subcategories": sorted(subs.values(), key=lambda x: x["name"])}


def paginate(items, page, per_page):
    total = len(items)
    page = max(1, page)
    return items[(page - 1) * per_page: page * per_page], {
        "total": total, "page": page, "per_page": per_page,
        "pages": max(1, math.ceil(total / per_page)) if total else 0}


def split(v):
    return [x for x in (v or "").split(",") if x]  # accept "a" and "a,b" checkbox lists


@router.get("/home")
def home(db: Session = Depends(get_db)):
    prods, combos = active_products(db), active_combos(db)
    by_cat = lambda slug, n=10: [sz.product(p) for p in prods if p.category and p.category.slug == slug][:n]
    organic = [p for p in prods if (p.category and p.category.slug == "organic-certified")
               or "organic_certified" in p.flags]
    cats = list(db.scalars(select(Category).where(Category.is_active.is_(True),
                                                  Category.parent_id.is_(None)).order_by(Category.sort_order)))
    featured = [c for c in cats if c.is_featured_tile] or cats[:11]
    return {
        "sections": [sz.section(s) for s in db.scalars(select(HomeSection).where(
            HomeSection.is_active.is_(True)).order_by(HomeSection.sort_order))],
        "banners": [sz.banner(b) for b in db.scalars(select(Banner).where(
            Banner.is_active.is_(True)).order_by(Banner.placement, Banner.sort_order))],
        "categories": [sz.category(c) for c in featured],
        "all_categories": [sz.category(c) for c in cats],
        "brands": [sz.brand(b) for b in db.scalars(select(Brand).where(
            Brand.is_active.is_(True)).order_by(Brand.sort_order))],
        "top_selling": [sz.product(p) for p in sorted(
            [p for p in prods if "best_selling" in p.flags] or prods,
            key=lambda p: -(p.sold_count or 0))[:4]],
        "combos": [sz.combo(c) for c in combos[:10]],
        "testimonials": [sz.testimonial(t) for t in db.scalars(select(Testimonial).where(
            Testimonial.is_active.is_(True)).order_by(Testimonial.sort_order))],
        "rails": {"honey": by_cat("honey"), "dates": by_cat("dates"), "cooking": by_cat("oil-ghee"),
                  "oil-ghee": by_cat("oil-ghee"),
                  "organic-certified": [sz.product(p) for p in organic[:10]]},
        "just_for_you": {"items": [sz.product(p) for p in prods[:10]], "total": len(prods)},
    }


@router.get("/categories")
def categories(db: Session = Depends(get_db)):
    return [sz.category(c) for c in db.scalars(select(Category).where(
        Category.is_active.is_(True), Category.parent_id.is_(None)).order_by(Category.sort_order))]


@router.get("/collections/{slug}")
def collection(slug: str, subcategory: str | None = None, brand: str | None = None,
               flag: str | None = None, min_price: float | None = None, max_price: float | None = None,
               item_type: str = "all", sort: str = "default", page: int = 1, per_page: int = 16,
               db: Session = Depends(get_db)):
    cat = db.scalar(select(Category).where(Category.slug == slug))
    if not cat:
        raise HTTPException(404, "Category not found")
    prods, combos = active_products(db), active_combos(db)
    if slug == "offer-zone":
        base_p = [p for p in prods if discounted(p) or "offered_items" in p.flags]
        base_c = [c for c in combos if discounted(c)]
    elif cat.parent_id:  # a subcategory opened directly
        base_p = [p for p in prods if p.subcategory_id == cat.id]
        base_c = []
    else:
        base_p = [p for p in prods if p.category_id == cat.id]
        if slug == "organic-certified":
            base_p = list({p.id: p for p in base_p + [p for p in prods if "organic_certified" in p.flags]}.values())
        base_c = [c for c in combos if c.category_id == cat.id]
    facet_data = facets(base_p, base_c if cat.is_mixed_products_combos else [], cat if not cat.parent_id else None)

    subs, brands, flags = split(subcategory), split(brand), split(flag)
    ps = [p for p in base_p
          if (not subs or (p.subcategory and p.subcategory.slug in subs))
          and (not brands or (p.brand and p.brand.slug in brands))
          and (not flags or set(flags) & set(p.flags))]
    # Combos have no brand/flag/subcategory, so those filters exclude them.
    cs = [] if (subs or brands or flags) else base_c
    if item_type == "products":
        cs = []
    elif item_type == "combos":
        ps = []
    elif not cat.is_mixed_products_combos:
        cs = []  # "all" on a normal category is products; combos only when asked for
    in_price = lambda x: (min_price is None or float(x.price) >= min_price) and \
                         (max_price is None or float(x.price) <= max_price)
    items = sort_items([("product", p) for p in ps if in_price(p)] +
                       [("combo", c) for c in cs if in_price(c)], sort)
    page_items, meta = paginate(items, page, per_page)
    return {"category": sz.category(cat), "items": render(page_items), **meta, "facets": facet_data}


@router.get("/search/suggest")
def suggest(q: str = "", db: Session = Depends(get_db)):
    if len(q.strip()) < 2:
        return {"items": []}
    like = f"%{q.strip()}%"
    rows = db.scalars(select(Product).where(Product.status == "active", or_(
        Product.title.ilike(like), Product.slug.ilike(like.replace(" ", "-")),
        Product.sku.ilike(like))).order_by(Product.sold_count.desc()).limit(8))
    return {"items": [sz.product(p) for p in rows]}


@router.get("/search")
def search(keyword: str = "", q: str | None = None, brand: str | None = None, flag: str | None = None,
           min_price: float | None = None, max_price: float | None = None, sort: str = "default",
           page: int = 1, per_page: int = 12, db: Session = Depends(get_db)):
    kw = (keyword or q or "").strip().lower()
    prods = active_products(db)
    if kw:
        terms = kw.split()
        def hit(p):
            hay = " ".join(filter(None, [p.title, p.slug.replace("-", " "), p.sku,
                                         p.category.name if p.category else "",
                                         p.subcategory.name if p.subcategory else "",
                                         p.brand.name if p.brand else ""])).lower()
            return all(t in hay for t in terms)
        prods = [p for p in prods if hit(p)]
    facet_data = facets(prods, [])
    brands, flags = split(brand), split(flag)
    prods = [p for p in prods if (not brands or (p.brand and p.brand.slug in brands))
             and (not flags or set(flags) & set(p.flags))
             and (min_price is None or float(p.price) >= min_price)
             and (max_price is None or float(p.price) <= max_price)]
    items = sort_items([("product", p) for p in prods], sort)
    page_items, meta = paginate(items, page, per_page)
    return {"keyword": kw, "category": None, "items": render(page_items), **meta, "facets": facet_data}


@router.get("/products")
def products(offset: int = 0, limit: int = Query(10, le=100), db: Session = Depends(get_db)):
    prods = active_products(db)
    return {"items": [sz.product(p) for p in prods[offset:offset + limit]], "total": len(prods),
            "offset": offset, "limit": limit}


def review_summary(reviews):
    n = len(reviews)
    dist = {str(i): sum(1 for r in reviews if r.rating == i) for i in (5, 4, 3, 2, 1)}
    rec = [r for r in reviews if r.is_recommended is not None]
    return {"average": round(sum(r.rating for r in reviews) / n, 2) if n else 0, "count": n,
            "recommended_percent": round(100 * sum(1 for r in rec if r.is_recommended) / len(rec)) if rec
            else (round(100 * sum(1 for r in reviews if r.rating >= 4) / n) if n else 0),
            "distribution": dist}


@router.get("/products/{slug}")
def product_detail(slug: str, db: Session = Depends(get_db)):
    p = db.scalar(select(Product).where(Product.slug == slug, Product.status == "active"))
    if not p:
        raise HTTPException(404, "Product not found")
    prods = active_products(db)
    siblings = sorted([x for x in prods if p.product_group_id and x.product_group_id == p.product_group_id],
                      key=lambda x: x.size_sort_order)
    related = [x for x in prods if x.id != p.id and x.category_id == p.category_id][:12]
    fbt_ids = [r.related_product_id for r in db.scalars(select(ProductRelation).where(
        ProductRelation.product_id == p.id, ProductRelation.relation == "frequently_bought_together")
        .order_by(ProductRelation.sort_order))]
    fbt = [x for x in prods if x.id in fbt_ids] or \
          [x for x in prods if x.id != p.id and x.category_id != p.category_id and "best_selling" in x.flags][:4]
    reviews = list(db.scalars(select(Review).where(Review.product_id == p.id, Review.status == "approved")
                              .order_by(Review.created_at.desc())))
    return {"product": sz.product(p), "siblings": [sz.product(x) for x in siblings],
            "related": [sz.product(x) for x in related],
            "frequently_bought_together": [sz.product(x) for x in fbt[:4]],
            "reviews": [sz.review(r) for r in reviews], "review_summary": review_summary(reviews)}


@router.post("/products/{slug}/reviews", status_code=201)
def add_review(slug: str, data: ReviewIn, db: Session = Depends(get_db), user=Depends(optional_customer)):
    p = db.scalar(select(Product).where(Product.slug == slug))
    if not p:
        raise HTTPException(404, "Product not found")
    # Demo default store.reviews_auto_approve=true so reviews show at once;
    # turn it off in Admin > Settings to moderate (Admin > Reviews).
    status = "approved" if setting(db, "store.reviews_auto_approve", True) else "pending"
    r = Review(product_id=p.id, customer_id=user.id if user else None,
               reviewer_name=data.name or (user.full_name if user else "Guest"),
               rating=data.rating, body=data.body, is_recommended=data.is_recommended, status=status)
    db.add(r)
    db.flush()
    if status == "approved":
        refresh_rating(db, p)
    db.commit()
    return sz.review(r)


def refresh_rating(db, p):
    rows = list(db.scalars(select(Review).where(Review.product_id == p.id, Review.status == "approved")))
    p.rating_count = len(rows)
    p.rating_average = round(sum(r.rating for r in rows) / len(rows), 2) if rows else 0


@router.get("/combos")
def combos(db: Session = Depends(get_db)):
    rows = active_combos(db)
    return {"items": [sz.combo(c) for c in rows], "total": len(rows)}


@router.get("/combos/{slug}")
def combo_detail(slug: str, db: Session = Depends(get_db)):
    c = db.scalar(select(Combo).where(Combo.slug == slug, Combo.status == "active"))
    if not c:
        raise HTTPException(404, "Combo not found")
    related = [x for x in active_combos(db) if x.id != c.id][:4]
    return {"combo": sz.combo(c), "related": [sz.combo(x) for x in related],
            "items_detail": [{**sz.product(i.product), "quantity": i.quantity} for i in c.items if i.product]}


@router.get("/brands")
def brands(db: Session = Depends(get_db)):
    return [sz.brand(b) for b in db.scalars(select(Brand).where(Brand.is_active.is_(True))
                                            .order_by(Brand.sort_order))]


@router.get("/brands/{slug}")
def brand_detail(slug: str, page: int = 1, per_page: int = 20, sort: str = "default",
                 db: Session = Depends(get_db)):
    b = db.scalar(select(Brand).where(Brand.slug == slug))
    if not b:
        raise HTTPException(404, "Brand not found")
    items = sort_items([("product", p) for p in active_products(db) if p.brand_id == b.id], sort)
    page_items, meta = paginate(items, page, per_page)
    return {"brand": sz.brand(b), "items": render(page_items), **meta}


@router.get("/districts")
def districts(db: Session = Depends(get_db)):
    return [{"id": d.id, "name": d.name, "delivery_charge": float(d.delivery_charge),
             "thanas": [{"id": t.id, "name": t.name} for t in d.thanas if t.is_active]}
            for d in db.scalars(select(District).where(District.is_active.is_(True))
                                .order_by(District.sort_order))]
