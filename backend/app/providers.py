"""Provider adapters, all driven by Admin -> Settings.

Working today: OTP demo, COD, bKash manual (TrxID), SMTP send (stdlib smtplib,
only if configured). Stubs with the exact seam where the real call goes:
Twilio / local BD SMS / custom HTTP SMS, bKash tokenized API, SSLCommerz,
Stripe. Stubs raise ProviderNotConfigured with a plain message instead of
pretending a message was sent or a payment taken. No keys are hard-coded.
"""
import logging, smtplib, urllib.request, urllib.parse, json as _json
from email.message import EmailMessage

log = logging.getLogger("natural_bazar.providers")

class ProviderNotConfigured(Exception):
    pass

# ---------------- OTP / SMS ----------------
def send_otp(cfg: dict, phone: str, code: str) -> dict:
    provider = cfg.get("otp.provider", "demo")
    minutes = cfg.get("otp.expiry_minutes", 5)
    text = (cfg.get("otp.template") or "Your code is {code}").format(code=code, minutes=minutes)
    if provider == "demo":
        log.info("OTP demo: would send to %s", phone)  # code only returned in DEBUG by the router
        return {"sent": True, "provider": "demo"}
    if provider == "twilio":
        # TODO(real): POST https://api.twilio.com/2010-04-01/Accounts/{otp.api_key}/Messages.json
        # basic-auth (api_key, api_secret), From=otp.sender_id, To=phone, Body=text.
        if not (cfg.get("otp.api_key") and cfg.get("otp.api_secret")):
            raise ProviderNotConfigured("Twilio is selected but otp.api_key / otp.api_secret are empty in Admin > Settings > OTP.")
        raise ProviderNotConfigured("Twilio adapter is a stub: add the Messages API call in app/providers.py send_otp().")
    if provider in ("local_bd_sms", "custom"):
        # Most BD bulk-SMS gateways are a simple GET/POST with api_key, senderid, number, message.
        if not (cfg.get("otp.base_url") and cfg.get("otp.api_key")):
            raise ProviderNotConfigured("Set otp.base_url and otp.api_key in Admin > Settings > OTP first.")
        payload = urllib.parse.urlencode({"api_key": cfg["otp.api_key"], "senderid": cfg.get("otp.sender_id", ""),
                                          "number": phone, "message": text}).encode()
        try:
            with urllib.request.urlopen(urllib.request.Request(cfg["otp.base_url"], data=payload), timeout=10) as r:
                return {"sent": r.status < 300, "provider": provider, "status": r.status}
        except Exception as e:  # gateway shape varies; surface it, do not fake success
            raise ProviderNotConfigured(f"SMS gateway call failed ({e}). Check otp.base_url / field names in app/providers.py.")
    raise ProviderNotConfigured(f"Unknown OTP provider: {provider}")

def send_sms(cfg: dict, phone: str, text: str) -> dict:
    if not cfg.get("sms.enabled"):
        return {"sent": False, "provider": cfg.get("sms.provider", "demo"), "skipped": "sms.enabled is off"}
    log.info("SMS to %s: %s", phone, text)
    return {"sent": cfg.get("sms.provider") == "demo", "provider": cfg.get("sms.provider", "demo")}

# ---------------- Payments ----------------
def payment_instructions(cfg: dict, method: str, total: float, advance: float, plan) -> dict:
    """Returns {status, gateway, message, ...} for a newly created order."""
    from .settings_service import bkash_api_configured, online_configured
    if method == "cod":
        return {"method": "cod", "status": "cod_due", "gateway": "cod", "advance_plan": None,
                "amount_due": total, "amount_remaining": total, "configured": True,
                "message": cfg.get("payment_cod.instructions") or "Pay in cash on delivery."}
    if method == "bkash":
        mode = cfg.get("payment_bkash.mode", "manual")
        if mode == "api" and not bkash_api_configured(cfg):
            return {"method": "bkash", "status": "pending", "gateway": "bkash_api", "advance_plan": plan,
                    "amount_due": advance, "amount_remaining": round(total - advance, 2), "configured": False,
                    "message": "bKash API mode is selected but app key/secret are not set. Configure them in Admin > Settings > bKash, or switch to manual mode. The order is saved as payment pending."}
        if mode == "api":
            # TODO(real): grant token -> create payment -> return bkashURL -> execute on callback.
            return {"method": "bkash", "status": "pending", "gateway": "bkash_api", "advance_plan": plan,
                    "amount_due": advance, "amount_remaining": round(total - advance, 2), "configured": True,
                    "redirect_url": None,
                    "message": "bKash API adapter is a stub (app/providers.py): keys are saved, the create/execute calls still need wiring. Order saved as payment pending."}
        return {"method": "bkash", "status": "pending", "gateway": "bkash_manual", "advance_plan": plan,
                "amount_due": advance, "amount_remaining": round(total - advance, 2), "configured": True,
                "merchant_number": cfg.get("payment_bkash.merchant_number"),
                "message": (cfg.get("payment_bkash.instructions") or "") +
                           " We will verify your TrxID and confirm the order."}
    # online
    provider = cfg.get("payment_online.provider", "sslcommerz")
    if not online_configured(cfg):
        return {"method": "online", "status": "pending", "gateway": provider, "advance_plan": plan,
                "amount_due": advance, "amount_remaining": round(total - advance, 2), "configured": False,
                "redirect_url": None,
                "message": f"Online payment ({provider}) is not configured yet. Add the store ID and password in Admin > Settings > Online payment. The order is saved as payment pending - no money was taken."}
    # TODO(real): SSLCommerz: POST {base_url}/gwprocess/v4/api.php -> GatewayPageURL; validate IPN.
    #             Stripe: create Checkout Session with the secret key -> session.url; verify webhook.
    return {"method": "online", "status": "pending", "gateway": provider, "advance_plan": plan,
            "amount_due": advance, "amount_remaining": round(total - advance, 2), "configured": True,
            "redirect_url": None,
            "message": f"{provider} keys are saved; the redirect call in app/providers.py still needs wiring. Order saved as payment pending."}

# ---------------- Email ----------------
def send_email(cfg: dict, to: str, subject: str, body: str) -> dict:
    if not cfg.get("email.enabled") or not cfg.get("email.smtp_host"):
        log.info("Email skipped (SMTP not configured): %s -> %s", subject, to)
        return {"sent": False, "skipped": "SMTP not configured in Admin > Settings > Email"}
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{cfg.get('email.from_name','Natural Bazar')} <{cfg.get('email.from_address')}>" 
    msg["To"] = to
    msg.set_content(body)
    with smtplib.SMTP(cfg["email.smtp_host"], int(cfg.get("email.smtp_port", 587)), timeout=15) as s:
        if cfg.get("email.use_tls", True):
            s.starttls()
        if cfg.get("email.smtp_username"):
            s.login(cfg["email.smtp_username"], cfg.get("email.smtp_password") or "")
        s.send_message(msg)
    return {"sent": True}
