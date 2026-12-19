"""Alembic env: URL comes from DATABASE_URL (app.config), metadata from app.models."""
from logging.config import fileConfig
from alembic import context
from sqlalchemy import engine_from_config, pool
from app import config, models  # noqa: F401
from app.database import Base

cfg = context.config
cfg.set_main_option("sqlalchemy.url", config.DATABASE_URL)
if cfg.config_file_name:
    fileConfig(cfg.config_file_name)
target_metadata = Base.metadata

def run_migrations_offline():
    context.configure(url=config.DATABASE_URL, target_metadata=target_metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()

def run_migrations_online():
    connectable = engine_from_config(cfg.get_section(cfg.config_ini_section, {}),
                                     prefix="sqlalchemy.", poolclass=pool.NullPool)
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()

run_migrations_offline() if context.is_offline_mode() else run_migrations_online()
