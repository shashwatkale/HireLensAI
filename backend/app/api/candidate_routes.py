from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.security import AuthenticatedUser, require_hr_roles
from app.database.audit_models import EvaluationAudit
from app.database.connection import get_db
from app.database.models import Candidate, CandidateShortlist, Job
from app.extraction.contact_extractor import extract_and_store_contact
from app.rag.vector_store import ResumeVectorStore
from app.schemas.shortlist_schema import ShortlistRequest

router = APIRouter(
    prefix="/api/v1/candidates",
    tags=["Candidate Search"],
)


def _upsert_decision(
    db: Session,
    candidate_id: str,
    decision: str,
    request: ShortlistRequest,
    actor_email: str,
):
    candidate = db.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found.")

    if request.job_id:
        job = db.get(Job, request.job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found.")

    existing = db.scalars(
        select(CandidateShortlist).where(
            CandidateShortlist.candidate_id == candidate_id,
            CandidateShortlist.job_id == request.job_id,
        )
    ).first()

    if existing is None:
        shortlist = CandidateShortlist(
            candidate_id=candidate_id,
            job_id=request.job_id,
            thread_id=request.thread_id,
            decision=decision,
            shortlisted_by=actor_email,
            comments=request.comments,
        )
        db.add(shortlist)
    else:
        shortlist = existing
        shortlist.decision = decision
        shortlist.shortlisted_by = actor_email
        if request.thread_id:
            shortlist.thread_id = request.thread_id
        if request.comments:
            shortlist.comments = request.comments

    db.add(
        EvaluationAudit(
            thread_id=request.thread_id,
            candidate_id=candidate_id,
            actor_id=actor_email,
            action=f"candidate_{decision}",
            feedback=request.comments,
            details={"job_id": request.job_id, "decision": decision},
        )
    )
    db.commit()
    db.refresh(shortlist)
    return candidate, shortlist


@router.get("/")
def list_candidates(
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    candidates = db.scalars(
        select(Candidate).order_by(Candidate.created_at.desc())
    ).all()
    shortlists = db.scalars(select(CandidateShortlist)).all()
    decision_by_candidate: dict[str, str] = {}
    for item in shortlists:
        if (
            item.candidate_id not in decision_by_candidate
            or item.decision == "shortlisted"
        ):
            decision_by_candidate[item.candidate_id] = item.decision

    return [
        {
            "candidate_id": candidate.id,
            "filename": candidate.filename,
            "full_name": candidate.full_name,
            "headline": candidate.headline,
            "skills": candidate.profile.get("skills", []),
            "experience_years": candidate.profile.get("experience_years"),
            "status": candidate.processing_status,
            "shortlist_decision": decision_by_candidate.get(
                candidate.id,
                "pending",
            ),
            "created_at": candidate.created_at.isoformat(),
        }
        for candidate in candidates
    ]


@router.get("/search")
def search_candidates(
    query: str,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    limit: int = 10,
):
    _ = current_user
    if not query.strip():
        raise HTTPException(
            status_code=400,
            detail="Search query cannot be empty.",
        )

    if not 1 <= limit <= 30:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 30.",
        )

    vector_store = ResumeVectorStore()
    return {
        "query": query,
        "results": vector_store.search(query=query, limit=limit),
    }


@router.get("/{candidate_id}")
def get_candidate_detail(
    candidate_id: str,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    candidate = db.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found.")

    shortlists = db.scalars(
        select(CandidateShortlist).where(
            CandidateShortlist.candidate_id == candidate_id
        )
    ).all()

    return {
        "candidate_id": candidate.id,
        "filename": candidate.filename,
        "full_name": candidate.full_name,
        "headline": candidate.headline,
        "processing_status": candidate.processing_status,
        "created_at": candidate.created_at.isoformat(),
        "profile": candidate.profile,
        "shortlists": [
            {
                "shortlist_id": s.id,
                "job_id": s.job_id,
                "thread_id": s.thread_id,
                "decision": s.decision,
                "shortlisted_by": s.shortlisted_by,
                "comments": s.comments,
                "communication_status": s.communication_status,
                "interview_status": s.interview_status,
                "shortlisted_at": s.shortlisted_at.isoformat(),
            }
            for s in shortlists
        ],
    }


@router.post("/{candidate_id}/shortlist")
def shortlist_candidate(
    candidate_id: str,
    request: ShortlistRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    candidate, shortlist = _upsert_decision(
        db=db,
        candidate_id=candidate_id,
        decision="shortlisted",
        request=request,
        actor_email=current_user.email,
    )

    try:
        contact = extract_and_store_contact(
            db=db,
            candidate=candidate,
            actor_id=current_user.email,
            force=False,
        )
        extraction_status = contact.extraction_status
    except Exception:  # noqa: BLE001 - shortlist decision remains persisted even if contact extraction fails
        extraction_status = "failed"

    return {
        "status": "shortlisted",
        "shortlist_id": shortlist.id,
        "candidate_id": candidate.id,
        "job_id": shortlist.job_id,
        "shortlisted_by": shortlist.shortlisted_by,
        "shortlisted_at": shortlist.shortlisted_at.isoformat(),
        "contact_extraction_status": extraction_status,
    }


@router.post("/{candidate_id}/reject")
def reject_candidate(
    candidate_id: str,
    request: ShortlistRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _, shortlist = _upsert_decision(
        db=db,
        candidate_id=candidate_id,
        decision="rejected",
        request=request,
        actor_email=current_user.email,
    )
    return {
        "status": "rejected",
        "shortlist_id": shortlist.id,
        "candidate_id": candidate_id,
        "job_id": shortlist.job_id,
    }


@router.post("/{candidate_id}/pending")
def mark_candidate_pending(
    candidate_id: str,
    request: ShortlistRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _, shortlist = _upsert_decision(
        db=db,
        candidate_id=candidate_id,
        decision="pending",
        request=request,
        actor_email=current_user.email,
    )
    return {
        "status": "pending",
        "shortlist_id": shortlist.id,
        "candidate_id": candidate_id,
        "job_id": shortlist.job_id,
    }
