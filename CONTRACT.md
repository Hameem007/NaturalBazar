# Integration contract (all builders follow this)

Monorepo: `frontend/` Next.js 15.5 TS Tailwind4, `backend/` FastAPI+SQLAlchemy.
Backend: http://localhost:8000, API prefix `/api`. Frontend env `NEXT_PUBLIC_API_URL=http://localhost:8000/api`
DB: `DATABASE_URL` default `sqlite:///./natural_bazar.db`; Postgres via postgresql+psycopg://
Seed source: `frontend/src/data/seed.json` (backend seed reads `../frontend/src/data/seed.json` or its own copy if it makes one - keep one source, backend reads that path relative to repo, with env SEED_PATH override)

## Catalog item shapes (API returns exactly these keys, snake_case)
Product: {id,sku,slug,title,size_label,product_group_slug,category_slug,subcategory_slug,brand_slug,brand_name,price,compare_at_price,stock_quantity,flags:[],description_html,country_of_origin,video_url,image_path,gallery:[],rating_average,rating_count}
Combo: {id,sku,slug,title,category_slug,price,compare_at_price,image_path,description_html,items:[{product_slug,title,quantity}]}
Category: seed fields + children:[]
Brand, Banner, Testimonial, HomeSection: seed fields.

## Endpoints
GET /api/health -> {ok:true,db:"sqlite|postgresql",parts:[1..8]}
GET /api/settings/public -> {store:{},delivery:{flat_charge:70,...},payments:{cod:{enabled},bkash:{enabled,mode,merchant_number},online:{enabled,provider}},advance_plans:[50,75,100],auth:{otp_enabled,google_enabled},chat:{},analytics:{}}  NO secrets
GET /api/home -> {sections,banners,categories(featured),brands,top_selling,combos,testimonials,rails:{honey:[],dates:[],cooking:[],"organic-certified":[]},just_for_you:{items,total}}
GET /api/categories ; GET /api/collections/{slug}?subcategory=&brand=&flag=&min_price=&max_price=&item_type=all|products|combos&sort=default|latest|oldest|price_asc|price_desc|offered&page=1&per_page=16
 -> {category,items:[{type:"product|combo",...item}],total,page,per_page,pages,facets:{price:{min,max},brands:[],flags:[],subcategories:[]}}
GET /api/search/suggest?q= -> {items:[product...max8]}
GET /api/search?keyword=&brand=&flag=&min_price=&max_price=&sort=default|best_selling|latest|price_asc|price_desc&page=1 -> same list shape, per_page 12
GET /api/products/{slug} -> {product,siblings:[],related:[12],frequently_bought_together:[],reviews:[],review_summary:{average,count,recommended_percent,distribution:{5:n,...}}}
POST /api/products/{slug}/reviews {rating,body,name?} auth optional -> review (pending unless demo auto-approve setting; default approved in demo for visibility, document)
GET /api/combos ; GET /api/combos/{slug}
GET /api/brands ; GET /api/brands/{slug}?page= -> {brand,items,total,page,pages}
GET /api/products?offset=&limit= (Just For You load more) -> {items,total}
GET /api/districts -> [{id,name,delivery_charge,thanas:[{id,name}]}]
POST /api/coupons/validate {code,subtotal} -> {valid,discount,message}
POST /api/orders {items:[{type,slug,quantity}],shipping:{full_name,phone,email,address,district,thana},payment:{method:cod|bkash|online,advance_plan:50|75|100|null,trxid?,payer_phone?},coupon_code?,notes?} auth optional
 -> {order_number,total,subtotal,delivery_charge,discount,status,payment:{...instructions}}
GET /api/track/{order_number}
Auth: POST /api/auth/register {full_name,email?,phone?,password}; POST /api/auth/login {identifier,password};
 POST /api/auth/otp/request {phone} -> {sent:true,provider:"demo",dev_code: only if OTP demo+DEBUG}; POST /api/auth/otp/verify {phone,code,full_name?}
 GET /api/auth/google -> {configured:false,message} (settings-ready)
 All auth success -> {token,customer:{id,full_name,email,phone,role}}
 Bearer JWT (implement HS256 with stdlib hmac to avoid extra deps, or PyJWT)
Me: GET /api/me ; PATCH /api/me ; GET /api/me/dashboard ; GET /api/me/orders ; GET/POST/DELETE /api/me/addresses[/{id}] ;
 GET/POST/DELETE /api/me/wishlist[/{slug}] ; GET/POST /api/me/tickets
Pages: GET /api/pages/{slug}
Admin (role=admin bearer): GET /api/admin/stats; CRUD-ish:
 GET/POST/PATCH/DELETE /api/admin/{products|categories|brands|combos|coupons|banners|testimonials|pages|home-sections}[/{id}]
 GET /api/admin/orders; PATCH /api/admin/orders/{id} {status}; GET /api/admin/customers; GET/PATCH /api/admin/reviews[/{id}]; GET/PATCH /api/admin/tickets[/{id}]
 GET /api/admin/settings -> {groups:{group:[{key,value,is_secret,masked,label,type}]}} secrets masked "••••1234" or ""
 PUT /api/admin/settings {values:{"otp.provider":"demo",...}} ignores masked unchanged values

Demo admin: admin@naturalbazar.demo / Admin1234! (README: change immediately)
Demo customer: customer@naturalbazar.demo / Customer1234!

## Frontend rules
- src/lib/api.ts: API base, fetch helpers with seed.json fallback for READ catalog endpoints when API unreachable (so build/render never breaks), mutations call API and show clear error if down.
- Auth token in localStorage `nb_token`, customer `nb_customer`; cart localStorage `nb_cart`.
- Routes: / , /collections/[slug], /products/[slug], /combos, /combo/[slug], /search, /checkout, /order-confirmation/[orderNumber], /login, /register, /account, /account/orders, /account/addresses, /account/wishlist, /account/tickets, /track-order, /all-brands, /brand/[slug], /page/[slug], /admin, /admin/[section] or specific admin pages, /style-guide, not-found
- Original Natural Bazar brand/copy/art (SVG pack art), no copied/hotlinked assets. Tokens orange #F97316 dark green #0B2E24 cream #FFF7ED.
- Tailwind v4 (@import "tailwindcss"; @theme). Next 15: params/searchParams are Promises in server pages.
