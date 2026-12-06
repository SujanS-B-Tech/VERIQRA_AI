"""Explicit CLI script for seeding Veriqra AI demo accounts, workspaces, and sample submissions."""

from app.core.database import Base, SessionLocal, engine
from app.models import governance, submission, user, workspace  # noqa: F401
from app.services.submission_service import seed_default_submissions
from app.services.user_service import get_user_by_email, seed_default_users
from app.services.workspace_service import seed_default_workspaces


def main() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_default_users(db)
        admin = get_user_by_email(db, "sujan@veriqra.ai")
        if admin:
            seed_default_workspaces(db, admin)
            seed_default_submissions(db, admin)
    print("Veriqra AI demo governance data seeded successfully.")


if __name__ == "__main__":
    main()
