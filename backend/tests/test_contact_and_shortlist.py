from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth.security import (
    AuthenticatedUser,
    create_access_token,
)
from app.database.audit_models import EvaluationAudit  # noqa: F401
from app.database.connection import Base, get_db
from app.database.models import Candidate, CandidateContact
from app.extraction.contact_extractor import (
    extract_and_store_contact,
    extract_contact_from_text,
    validate_and_normalize_email,
    validate_and_normalize_phone,
)
from app.main import app


def _make_sqlite_session():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def test_email_and_phone_validation():
    email, email_ok = validate_and_normalize_email("  Jane.Doe@Example.COM ")
    assert email_ok is True
    assert email == "Jane.Doe@example.com"

    bad_email, bad_ok = validate_and_normalize_email("not-an-email")
    assert bad_ok is False
    assert bad_email is None

    phone, phone_ok = validate_and_normalize_phone("+91 98765 43210")
    assert phone_ok is True
    assert phone == "+919876543210"

    year_range, year_ok = validate_and_normalize_phone("2021-2024")
    assert year_ok is False
    assert year_range is None


def test_extract_contact_from_text_strict_grounding():
    sample = (
        "Aarav Sharma\n"
        "Senior Backend Engineer\n"
        "Location: Bengaluru, India\n"
        "Email: aarav.sharma@hirelens.dev\n"
        "Phone: +91 98765 43210\n"
        "Experience: 2021-2025\n"
    )
    result = extract_contact_from_text(sample, use_llm_fallback=False)
    assert result["email"] == "aarav.sharma@hirelens.dev"
    assert result["email_verified"] is True
    assert result["phone"] == "+919876543210"
    assert result["phone_verified"] is True
    assert result["location"] == "Bengaluru, India"
    assert result["extraction_status"] == "extracted"


def test_shortlist_routes_require_authentication():
    with TestClient(app) as client:
        response = client.get("/api/v1/shortlisted")
        assert response.status_code == 401


def test_shortlist_extract_contact_and_preserve_original_on_correction(monkeypatch):
    session_factory = _make_sqlite_session()

    def override_get_db():
        with session_factory() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    sample_resume = (
        "Priya Nair\nLocation: Pune, India\n"
        "Email: priya.nair@example.org\nPhone: +91 98200 11223\n"
    )
    monkeypatch.setattr(
        "app.extraction.contact_extractor.load_candidate_resume_text",
        lambda candidate: (sample_resume, candidate.filename),
    )

    with session_factory() as db:
        db.add(
            Candidate(
                id="cand-001",
                filename="priya_nair.pdf",
                full_name="Priya Nair",
                headline="ML Engineer",
                profile={"skills": ["Python", "FastAPI"]},
                processing_status="completed",
            )
        )
        db.commit()

    token = create_access_token(
        AuthenticatedUser(
            id="user-1",
            email="hr@hirelens.local",
            full_name="HR Admin",
            role="hr_admin",
        )
    )
    headers = {"Authorization": f"Bearer {token}"}

    try:
        with TestClient(app) as client:
            # Non-shortlisted candidates cannot expose contact details.
            denied = client.get(
                "/api/v1/shortlisted/cand-001/contact",
                headers=headers,
            )
            assert denied.status_code == 403

            # Shortlisting triggers automatic contact extraction.
            shortlist_resp = client.post(
                "/api/v1/candidates/cand-001/shortlist",
                json={"comments": "Strong FastAPI and RAG projects"},
                headers=headers,
            )
            assert shortlist_resp.status_code == 200
            data = shortlist_resp.json()
            assert data["status"] == "shortlisted"
            assert data["contact_extraction_status"] == "extracted"

            contact_resp = client.get(
                "/api/v1/shortlisted/cand-001/contact",
                headers=headers,
            )
            assert contact_resp.status_code == 200
            contact_data = contact_resp.json()
            assert contact_data["email"] == "priya.nair@example.org"
            assert contact_data["phone"] == "+919820011223"
            assert contact_data["extraction_status"] == "extracted"

            # Manual correction preserves original extracted values.
            patch_resp = client.patch(
                "/api/v1/shortlisted/cand-001/contact",
                json={
                    "email": "priya.updated@example.org",
                    "email_verified": True,
                    "correction_note": "Candidate shared updated personal email",
                },
                headers=headers,
            )
            assert patch_resp.status_code == 200
            updated = patch_resp.json()
            assert updated["email"] == "priya.updated@example.org"
            assert updated["original_email"] == "priya.nair@example.org"
            assert updated["email_verified"] is True
            assert updated["manually_corrected"] is True

            # Idempotent re-extraction keeps manually corrected value intact.
            with session_factory() as db:
                cand = db.get(Candidate, "cand-001")
                assert cand is not None
                contact = extract_and_store_contact(
                    db=db,
                    candidate=cand,
                    actor_id="hr@hirelens.local",
                    force=True,
                )
                assert isinstance(contact, CandidateContact)
                assert contact.email == "priya.updated@example.org"
                assert contact.original_email == "priya.nair@example.org"
    finally:
        app.dependency_overrides.clear()
