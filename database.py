"""Подключение к БД. DATABASE_URL берётся из окружения (см. .env.example / docker-compose.yml)."""
import os

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./openair.db")  # sqlite - только для локальных тестов
INGEST_TOKEN = os.environ.get("INGEST_TOKEN", "")

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
