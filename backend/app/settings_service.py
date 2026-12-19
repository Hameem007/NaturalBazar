"""Settings: defaults, typed get/set, masking, and the public (secret-free) view.

Every integration the owner may wire up later lives here and is edited in
Admin -> Settings, not in code: OTP/SMS provider, bKash, online gateway
(SSLCommerz/Stripe), SMTP, Google sign-in, chat, analytics.
Defaults are demo-safe: OTP=demo, COD on, bKash manual with a placeholder
number, online enabled but unconfigured. No real secrets are seeded.
"""
import json

from sqlalchemy import select

from .models import Setting

# (key, default, group, is_secret, label, type, options, help)
S = lambda k, v, g, label, t="string", secret=False, options=None, help=None: (k, v, g, secret, label, t, options, help)

DEFAULTS = [
    # store
    S("store.name", "Natural Bazar", "store", "Store name"),
    S("store.tagline", "Natural food, honestly packed", "store", "Tagline"),
    S("store.phone", "+8801700000000", "store", "Hotline"),
    S("store.whatsapp", "+8801700000000", "store", "WhatsApp number"),
    S("store.email", "hello@naturalbazar.demo", "store", "Support email"),
    S("store.address", "Dhaka, Bangladesh", "store", "Address"),
    S("store.currency", "BDT", "store", "Currency"),
    S("store.currency_symbol", "৳", "store", "Currency symbol"),
    S("store.logo_path", "logo.svg", "store", "Logo path"),
    S("store.facebook_url", "", "store", "Facebook URL"),
    S("store.youtube_url", "", "store", "YouTube URL"),
    S("store.instagram_url", "", "store", "Instagram URL"),
    S("store.trade_licence", "", "store", "Trade licence no."),
    S("store.reviews_auto_approve", True, "store", "Auto-approve reviews (demo default)", "boolean",
      help="On in the demo so new reviews are visible immediately. Turn off in production to moderate first."),
    # delivery
    S("delivery.flat_charge", 70, "delivery", "Flat delivery charge (BDT)", "number"),
    S("delivery.mode", "flat", "delivery", "Charge mode", "select", options=["flat", "district"],
      help="flat = one charge everywhere; district = use each district's own charge."),
    S("delivery.free_above", 0, "delivery", "Free delivery above subtotal (0 = off)", "number"),
    S("delivery.free_delivery_flag", True, "delivery", "free_delivery flag waives the charge", "boolean"),
    S("delivery.estimated_days", "2-4", "delivery", "Estimated delivery days"),
    S("delivery.note", "Delivery charge is added at checkout.", "delivery", "Checkout note"),
    # otp
    S("otp.enabled", True, "otp", "OTP login enabled", "boolean"),
    S("otp.provider", "demo", "otp", "OTP provider", "select",
      options=["demo", "twilio", "local_bd_sms", "custom"],
      help="demo shows the code in the API response (DEBUG only) and sends nothing."),
    S("otp.api_key", "", "otp", "API key / account SID", "password", secret=True),
    S("otp.api_secret", "", "otp", "API secret / auth token", "password", secret=True),
    S("otp.sender_id", "NaturalBazar", "otp", "Sender ID / masking name"),
    S("otp.base_url", "", "otp", "Provider base URL (local BD SMS / custom)"),
    S("otp.length", 6, "otp", "Code length", "number"),
    S("otp.expiry_minutes", 5, "otp", "Code expiry (minutes)", "number"),
    S("otp.max_attempts", 5, "otp", "Max verify attempts", "number"),
    S("otp.template", "Your Natural Bazar code is {code}. It expires in {minutes} minutes.",
      "otp", "SMS template", "text"),
    # sms (transactional, separate from OTP if wanted)
    S("sms.enabled", False, "sms", "Order SMS enabled", "boolean"),
    S("sms.provider", "demo", "sms", "SMS provider", "select", options=["demo", "twilio", "local_bd_sms", "custom"]),
    S("sms.api_key", "", "sms", "API key", "password", secret=True),
    S("sms.api_secret", "", "sms", "API secret", "password", secret=True),
    S("sms.sender_id", "NaturalBazar", "sms", "Sender ID"),
    S("sms.base_url", "", "sms", "Provider base URL"),
    S("sms.order_template", "Natural Bazar: order {order_number} received, total {total} BDT.", "sms", "Order SMS template", "text"),
    # email
    S("email.enabled", False, "email", "Email enabled", "boolean"),
    S("email.smtp_host", "", "email", "SMTP host"),
    S("email.smtp_port", 587, "email", "SMTP port", "number"),
    S("email.smtp_username", "", "email", "SMTP username"),
    S("email.smtp_password", "", "email", "SMTP password", "password", secret=True),
    S("email.use_tls", True, "email", "Use STARTTLS", "boolean"),
    S("email.from_name", "Natural Bazar", "email", "From name"),
    S("email.from_address", "hello@naturalbazar.demo", "email", "From address"),
    # payment: cod
    S("payment_cod.enabled", True, "payment_cod", "Cash on delivery enabled", "boolean"),
    S("payment_cod.instructions", "Pay in cash when your order arrives. Please keep the exact amount ready if you can.",
      "payment_cod", "Instructions", "text"),
    # payment: bkash
    S("payment_bkash.enabled", True, "payment_bkash", "bKash enabled", "boolean"),
    S("payment_bkash.mode", "manual", "payment_bkash", "Mode", "select", options=["manual", "api"],
      help="manual = customer sends money and enters the TrxID; api = bKash checkout API (adapter stub)."),
    S("payment_bkash.merchant_number", "01700000000", "payment_bkash", "Merchant / personal number (demo placeholder)"),
    S("payment_bkash.account_type", "merchant", "payment_bkash", "Account type", "select", options=["merchant", "personal"]),
    S("payment_bkash.app_key", "", "payment_bkash", "App key (API mode)", "password", secret=True),
    S("payment_bkash.app_secret", "", "payment_bkash", "App secret (API mode)", "password", secret=True),
    S("payment_bkash.username", "", "payment_bkash", "Username (API mode)"),
    S("payment_bkash.password", "", "payment_bkash", "Password (API mode)", "password", secret=True),
    S("payment_bkash.sandbox", True, "payment_bkash", "Sandbox", "boolean"),
    S("payment_bkash.base_url", "https://tokenized.sandbox.bka.sh/v1.2.0-beta", "payment_bkash", "API base URL"),
    S("payment_bkash.instructions", "Send the advance amount to our bKash number, then enter the TrxID at checkout.",
      "payment_bkash", "Instructions", "text"),
    # payment: online
    S("payment_online.enabled", True, "payment_online", "Online payment enabled", "boolean",
      help="Shown at checkout. Until gateway keys are saved, orders are created as payment-pending with setup instructions."),
    S("payment_online.provider", "sslcommerz", "payment_online", "Provider", "select",
      options=["sslcommerz", "stripe", "custom"]),
    S("payment_online.store_id", "", "payment_online", "Store ID (SSLCommerz) / publishable key"),
    S("payment_online.store_password", "", "payment_online", "Store password / secret key", "password", secret=True),
    S("payment_online.sandbox", True, "payment_online", "Sandbox", "boolean"),
    S("payment_online.base_url", "https://sandbox.sslcommerz.com", "payment_online", "Gateway base URL"),
    S("payment_online.success_url", "http://localhost:3000/checkout/success", "payment_online", "Success URL"),
    S("payment_online.fail_url", "http://localhost:3000/checkout/fail", "payment_online", "Fail URL"),
    S("payment_online.cancel_url", "http://localhost:3000/checkout", "payment_online", "Cancel URL"),
    S("payment_online.ipn_url", "http://localhost:8000/api/payments/online/ipn", "payment_online", "IPN / webhook URL"),
    # advance plans
    S("advance_plans.plan_50_enabled", True, "advance_plans", "50% advance", "boolean"),
    S("advance_plans.plan_75_enabled", True, "advance_plans", "75% advance", "boolean"),
    S("advance_plans.plan_100_enabled", True, "advance_plans", "Full payment", "boolean"),
    S("advance_plans.default_plan", 50, "advance_plans", "Default plan", "number"),
    # auth
    S("auth.password_enabled", True, "auth", "Email/phone + password", "boolean"),
    S("auth.google_enabled", False, "auth", "Google sign-in enabled", "boolean"),
    S("auth.google_client_id", "", "auth", "Google client ID"),
    S("auth.google_client_secret", "", "auth", "Google client secret", "password", secret=True),
    S("auth.google_redirect_url", "http://localhost:3000/login", "auth", "Google redirect URL"),
    # chat
    S("chat.enabled", True, "chat", "Chat button enabled", "boolean"),
    S("chat.provider", "whatsapp", "chat", "Provider", "select", options=["whatsapp", "messenger", "crisp", "tawk", "custom"]),
    S("chat.whatsapp_number", "+8801700000000", "chat", "WhatsApp number"),
    S("chat.messenger_page_id", "", "chat", "Messenger page ID"),
    S("chat.widget_id", "", "chat", "Widget / property ID"),
    S("chat.greeting", "Assalamu alaikum, how can we help?", "chat", "Greeting"),
    # analytics
    S("analytics.ga4_measurement_id", "", "analytics", "GA4 measurement ID"),
    S("analytics.gtm_id", "", "analytics", "Google Tag Manager ID"),
    S("analytics.meta_pixel_id", "", "analytics", "Meta pixel ID"),
    S("analytics.meta_capi_token", "", "analytics", "Meta Conversions API token", "password", secret=True),
]


def seed_settings(db):
    existing = {s.key for s in db.scalars(select(Setting))}
    added = 0
    for i, (key, val, group, secret, label, typ, options, help_text) in enumerate(DEFAULTS):
        if key in existing:
            continue  # never overwrite the owner's edits
        db.add(Setting(key=key, value=json.dumps(val), group=group, is_secret=secret, label=label,
                       type=typ, options=options, help_text=help_text, sort_order=i))
        added += 1
    db.flush()
    return added


def all_settings(db) -> dict:
    out = {}
    for s in db.scalars(select(Setting)):
        try:
            out[s.key] = json.loads(s.value) if s.value is not None else None
        except Exception:
            out[s.key] = s.value
    return out


def get(db, key, default=None):
    s = db.scalar(select(Setting).where(Setting.key == key))
    if s is None:
        return default
    try:
        return json.loads(s.value) if s.value is not None else default
    except Exception:
        return s.value


def advance_plans(cfg) -> list[int]:
    return [p for p in (50, 75, 100) if cfg.get(f"advance_plans.plan_{p}_enabled", True)]


def online_configured(cfg) -> bool:
    return bool(cfg.get("payment_online.store_id") and cfg.get("payment_online.store_password"))


def bkash_api_configured(cfg) -> bool:
    return bool(cfg.get("payment_bkash.app_key") and cfg.get("payment_bkash.app_secret"))


def mask(value) -> str:
    v = "" if value is None else str(value)
    if not v:
        return ""
    return "••••" + v[-4:] if len(v) > 4 else "••••"


def is_masked(value) -> bool:
    return isinstance(value, str) and value.startswith("••••")


def public_settings(db) -> dict:
    """Explicit allow-list — secrets can never leak by adding a new setting."""
    c = all_settings(db)
    pick = lambda *keys: {k.split(".", 1)[1]: c.get(k) for k in keys}
    return {
        "store": pick("store.name", "store.tagline", "store.phone", "store.whatsapp", "store.email",
                      "store.address", "store.currency", "store.currency_symbol", "store.logo_path",
                      "store.facebook_url", "store.youtube_url", "store.instagram_url"),
        "delivery": {"flat_charge": c.get("delivery.flat_charge", 70), "mode": c.get("delivery.mode", "flat"),
                     "free_above": c.get("delivery.free_above", 0),
                     "estimated_days": c.get("delivery.estimated_days"), "note": c.get("delivery.note")},
        "payments": {
            "cod": {"enabled": bool(c.get("payment_cod.enabled", True)),
                    "instructions": c.get("payment_cod.instructions")},
            "bkash": {"enabled": bool(c.get("payment_bkash.enabled", True)),
                      "mode": c.get("payment_bkash.mode", "manual"),
                      "merchant_number": c.get("payment_bkash.merchant_number"),
                      "account_type": c.get("payment_bkash.account_type"),
                      "configured": c.get("payment_bkash.mode") != "api" or bkash_api_configured(c),
                      "instructions": c.get("payment_bkash.instructions")},
            "online": {"enabled": bool(c.get("payment_online.enabled", True)),
                       "provider": c.get("payment_online.provider", "sslcommerz"),
                       "sandbox": bool(c.get("payment_online.sandbox", True)),
                       "configured": online_configured(c)},
        },
        "advance_plans": advance_plans(c),
        "advance_default": c.get("advance_plans.default_plan", 50),
        "auth": {"otp_enabled": bool(c.get("otp.enabled", True)),
                 "otp_provider": c.get("otp.provider", "demo"),
                 "otp_length": c.get("otp.length", 6),
                 "password_enabled": bool(c.get("auth.password_enabled", True)),
                 "google_enabled": bool(c.get("auth.google_enabled")) and bool(c.get("auth.google_client_id"))},
        "chat": pick("chat.enabled", "chat.provider", "chat.whatsapp_number", "chat.messenger_page_id",
                     "chat.widget_id", "chat.greeting"),
        "analytics": pick("analytics.ga4_measurement_id", "analytics.gtm_id", "analytics.meta_pixel_id"),
    }
