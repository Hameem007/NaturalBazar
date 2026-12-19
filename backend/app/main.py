"""Natural Bazar API. Run: uvicorn app.main:app --reload --port 8000"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from . import config, models  # noqa: F401  (models registers every table)
from .database import Base, engine
from .routers import admin, auth, catalog, me, misc, orders

app = FastAPI(title="Natural Bazar API", version="1.0.0",
              description="All 8 parts: catalog, checkout, auth, account, admin/CMS and settings.")
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

@app.on_event("startup")
def startup():
    Base.metadata.create_all(engine)  # dev convenience; production should use Alembic

@app.get("/")
def root():
    return {"service": "natural-bazar", "api": "/api", "docs": "/docs", "health": "/api/health"}

for r in (misc.router, catalog.router, orders.router, auth.router, me.router, admin.router):
    app.include_router(r, prefix="/api")
