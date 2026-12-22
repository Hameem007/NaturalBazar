"""Natural Bazar API. Run: uvicorn app.main:app --reload --port 8000"""
import logging
import re

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from . import config, models  # noqa: F401  (models registers every table)
from .database import Base, engine, ensure_columns
from .routers import admin, auth, catalog, me, misc, orders

log = logging.getLogger("natural_bazar")

app = FastAPI(title="Natural Bazar API", version="1.0.0",
              description="All 8 parts: catalog, checkout, auth, account, admin/CMS and settings.")


class CatchServerErrors:
    """Turn an unhandled exception into a JSON 500. It sits inside CORSMiddleware,
    so the browser still gets CORS headers and shows the real error instead of
    reporting a network failure ("could not reach the server")."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        started = False

        async def tracking_send(message):
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, tracking_send)
        except Exception:
            log.exception("Unhandled error on %s %s", scope.get("method"), scope.get("path"))
            if started:
                raise
            await JSONResponse({"detail": "Something went wrong on the server. Please try again."},
                               status_code=500)(scope, receive, send)


# Order matters: the middleware added last is outermost, so CORS wraps the catcher.
app.add_middleware(CatchServerErrors)
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(IntegrityError)
def integrity_error(_: Request, exc: IntegrityError):
    msg = str(exc.orig)
    # SQLite: "UNIQUE constraint failed: categories.slug" / "NOT NULL constraint failed: banners.image_path"
    # Postgres: 'duplicate key value ... Key (slug)=(honey) already exists' / 'null value in column "x"'
    col = (re.search(r"failed: \w+\.(\w+)", msg) or re.search(r"Key \((\w+)\)", msg)
           or re.search(r'column "(\w+)"', msg))
    field = col.group(1).replace("_", " ") if col else "value"
    if "UNIQUE" in msg or "duplicate key" in msg:
        return JSONResponse({"detail": f"That {field} is already in use. Pick a different one."}, status_code=409)
    if "NOT NULL" in msg or "null value" in msg:
        return JSONResponse({"detail": f"{field.capitalize()} is required."}, status_code=422)
    return JSONResponse({"detail": "That change conflicts with existing data."}, status_code=409)


@app.on_event("startup")
def startup():
    Base.metadata.create_all(engine)  # dev convenience; production should use Alembic
    ensure_columns()  # adds columns introduced after a database was first created

@app.get("/")
def root():
    return {"service": "natural-bazar", "api": "/api", "docs": "/docs", "health": "/api/health"}

for r in (misc.router, catalog.router, orders.router, auth.router, me.router, admin.router):
    app.include_router(r, prefix="/api")
