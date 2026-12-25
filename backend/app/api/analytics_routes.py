from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth.security import AuthenticatedUser, require_hr_roles
from app.database.connection import get_db
from app.database.models import (
    Candidate,
    CandidateContact,
    CandidateEvaluationRecord,
    CandidateInterview,
    CandidateShortlist,
    Job,
    RecruitmentRun,
)

router = APIRouter(prefix="/api/v1/analytics", tags=["Recruitment Analytics"])


@router.get("/overview")
def get_recruitment_overview(
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    total_resumes = (
        db.scalar(select(func.count()).select_from(Candidate)) or 0
    )
    active_jobs = (
        db.scalar(
            select(func.count())
            .select_from(Job)
            .where(Job.status == "active")
        )
        or 0
    )
    shortlisted_candidates = (
        db.scalar(
            select(func.count(func.distinct(CandidateShortlist.candidate_id)))
            .where(CandidateShortlist.decision == "shortlisted")
        )
        or 0
    )
    evaluated_candidates = (
        db.scalar(
            select(
                func.count(
                    func.distinct(CandidateEvaluationRecord.candidate_id)
                )
            )
        )
        or 0
    )
    decided_candidates = (
        db.scalar(
            select(func.count(func.distinct(CandidateShortlist.candidate_id)))
            .where(
                CandidateShortlist.decision.in_(["shortlisted", "rejected"])
            )
        )
        or 0
    )
    candidates_pending_review = max(0, total_resumes - decided_candidates)
    contacts_extracted = (
        db.scalar(
            select(func.count())
            .select_from(CandidateContact)
            .where(
                CandidateContact.extraction_status.in_(
                    ["extracted", "partial", "manual_entry"]
                )
            )
        )
        or 0
    )
    interviews_scheduled = (
        db.scalar(
            select(func.count())
            .select_from(CandidateInterview)
            .where(
                CandidateInterview.status.in_(["scheduled", "rescheduled"])
            )
        )
        or 0
    )

    runs = db.scalars(
        select(RecruitmentRun).order_by(RecruitmentRun.updated_at.desc())
    ).all()
    workflow_status_counts: dict[str, int] = {}
    for run in runs:
        workflow_status_counts[run.status] = (
            workflow_status_counts.get(run.status, 0) + 1
        )

    return {
        "total_resumes_processed": total_resumes,
        "active_jobs": active_jobs,
        "candidates_pending_review": candidates_pending_review,
        "shortlisted_candidates": shortlisted_candidates,
        "contacts_extracted": contacts_extracted,
        "interviews_scheduled": interviews_scheduled,
        "evaluated_candidates": evaluated_candidates,
        "funnel": [
            {"stage": "Resumes Uploaded", "count": total_resumes},
            {"stage": "Evaluated", "count": evaluated_candidates},
            {"stage": "Shortlisted", "count": shortlisted_candidates},
            {"stage": "Contacts Extracted", "count": contacts_extracted},
            {"stage": "Interviews Scheduled", "count": interviews_scheduled},
        ],
        "workflow_status_distribution": [
            {"status": status, "count": count}
            for status, count in workflow_status_counts.items()
        ],
    }
