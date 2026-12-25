from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth.security import AuthenticatedUser, require_hr_roles
from app.database.audit_models import EvaluationAudit
from app.database.connection import get_db

router = APIRouter(
    prefix="/api/v1/audit",
    tags=["Evaluation Audit"],
)


class AuditFeedbackRequest(BaseModel):
    candidate_id: str | None = None
    action: str = Field(min_length=3, max_length=50)
    feedback: str = Field(default="", max_length=5000)
    details: dict = Field(default_factory=dict)


@router.post("/{thread_id}")
def record_audit(
    thread_id: str,
    request: AuditFeedbackRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    entry = EvaluationAudit(
        thread_id=thread_id,
        candidate_id=request.candidate_id,
        actor_id=current_user.email,
        action=request.action,
        feedback=request.feedback,
        details=request.details,
    )

    db.add(entry)
    db.commit()
    db.refresh(entry)

    return {
        "status": "recorded",
        "audit_id": entry.id,
        "thread_id": entry.thread_id,
        "action": entry.action,
    }


@router.get("/{thread_id}")
def get_audit_history(
    thread_id: str,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    entries = (
        db.query(EvaluationAudit)
        .filter(EvaluationAudit.thread_id == thread_id)
        .order_by(EvaluationAudit.created_at.asc())
        .all()
    )

    return {
        "thread_id": thread_id,
        "count": len(entries),
        "history": [
            {
                "audit_id": entry.id,
                "candidate_id": entry.candidate_id,
                "actor_id": entry.actor_id,
                "action": entry.action,
                "feedback": entry.feedback,
                "details": entry.details,
                "created_at": entry.created_at.isoformat(),
            }
            for entry in entries
        ],
    }
