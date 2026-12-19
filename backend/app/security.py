"""Stdlib-only security: PBKDF2-HMAC-SHA256 passwords, HS256 JWT (hmac)."""
import base64, hashlib, hmac, json, secrets, time
from . import config

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 240_000)
    return f"pbkdf2_sha256$240000${salt.hex()}${dk.hex()}"

def verify_password(password: str, stored: str | None) -> bool:
    if not stored:
        return False
    try:
        _, iters, salt, dk = stored.split("$")
        calc = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), int(iters))
        return hmac.compare_digest(calc.hex(), dk)
    except Exception:
        return False

def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()

def create_token(customer) -> str:
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {"sub": str(customer.id), "role": customer.role, "iat": now,
               "exp": now + config.JWT_EXPIRE_DAYS * 86400}
    msg = _b64(json.dumps(header).encode()) + "." + _b64(json.dumps(payload).encode())
    sig = hmac.new(config.JWT_SECRET.encode(), msg.encode(), hashlib.sha256).digest()
    return msg + "." + _b64(sig)

def decode_token(token: str) -> dict | None:
    try:
        msg, sig = token.rsplit(".", 1)
        expected = _b64(hmac.new(config.JWT_SECRET.encode(), msg.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        part = msg.split(".")[1]
        payload = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))
        return payload if payload.get("exp", 0) > time.time() else None
    except Exception:
        return None

def hash_code(code: str) -> str:
    return hashlib.sha256((config.JWT_SECRET + ":" + code).encode()).hexdigest()
