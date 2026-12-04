from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import settings

DATABASE_URL = settings.DATABASE_URL

engine = create_engine(DATABASE_URL)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    with SessionLocal() as db:
        yield db


def initialize_database():
    from app.db import models  # Register all tables before applying schema changes.

    with engine.begin() as connection:
        if connection.dialect.name == "postgresql":
            connection.execute(text("SELECT pg_advisory_xact_lock(682193704)"))

        Base.metadata.create_all(bind=connection)
        schema = inspect(connection)
        candidate_columns = {column["name"] for column in schema.get_columns("candidate_profiles")}
        if "resume_path" not in candidate_columns:
            connection.execute(text("ALTER TABLE candidate_profiles ADD COLUMN resume_path VARCHAR"))
        if "current_question_index" not in {
            column["name"] for column in schema.get_columns("interview_sessions")
        }:
            connection.execute(text(
                "ALTER TABLE interview_sessions "
                "ADD COLUMN current_question_index INTEGER NOT NULL DEFAULT 0"
            ))
