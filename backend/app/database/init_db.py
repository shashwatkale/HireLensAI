from app.auth.security import seed_default_hr_user
from app.database import audit_models, models  # noqa: F401
from app.database.connection import Base, SessionLocal, engine


def initialize_database():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_default_hr_user(db)
    print("Database tables initialized.")


if __name__ == "__main__":
    initialize_database()
