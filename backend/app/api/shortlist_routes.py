from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.security import AuthenticatedUser, require_hr_roles
from app.database.audit_models import EvaluationAudit
from app.database.connection import get_db
from app.database.models import (
    Candidate,
    CandidateCommunication,
    CandidateContact,
    CandidateInterview,
    CandidateShortlist,
    Job,
)
from app.extraction.contact_extractor import (
    extract_and_store_contact,
    validate_and_normalize_email,
    validate_and_normalize_phone,
)
from app.schemas.shortlist_schema import (
    CommunicationCreateRequest,
    ContactCorrectionRequest,
    InterviewCreateRequest,
    InterviewUpdateRequest,
    ShortlistStatusUpdateRequest,
)

router = APIRouter(tags=["Shortlisted Candidates & Contacts"])


def _require_shortlisted_candidate(
    db: Session,
    candidate_id: str,
) -> tuple[Candidate, CandidateShortlist]:
    candidate = db.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found.")

    shortlist = db.scalars(
        select(CandidateShortlist)
        .where(
            CandidateShortlist.candidate_id == candidate_id,
            CandidateShortlist.decision == "shortlisted",
        )
        .order_by(CandidateShortlist.shortlisted_at.desc())
    ).first()
    if not shortlist:
        raise HTTPException(
            status_code=403,
            detail=(
                "Contact details and operational records are restricted to "
                "explicitly shortlisted candidates."
            ),
        )
    return candidate, shortlist


def _serialize_contact(contact: CandidateContact | None) -> dict | None:
    if contact is None:
        return None
    return {
        "id": contact.id,
        "candidate_id": contact.candidate_id,
        "email": contact.email,
        "phone": contact.phone,
        "location": contact.location,
        "original_email": contact.original_email,
        "original_phone": contact.original_phone,
        "original_location": contact.original_location,
        "email_verified": contact.email_verified,
        "phone_verified": contact.phone_verified,
        "extraction_status": contact.extraction_status,
        "extraction_confidence": contact.extraction_confidence,
        "extracted_from_document_id": contact.extracted_from_document_id,
        "extracted_at": (
            contact.extracted_at.isoformat() if contact.extracted_at else None
        ),
        "manually_corrected": contact.manually_corrected,
        "updated_at": contact.updated_at.isoformat(),
    }


def _build_communication_template(
    template_type: str,
    candidate_name: str,
    job_title: str,
) -> tuple[str, str]:
    if template_type == "interview_invite":
        return (
            f"Interview Invitation — {job_title}",
            (
                f"Dear {candidate_name},\n\n"
                f"Thank you for your interest in the {job_title} position. "
                "Our team reviewed your background and would like to invite "
                "you for an interview.\n\n"
                "Please reply with your availability over the next few days.\n\n"
                "Best regards,\nHireLens HR Team"
            ),
        )
    if template_type == "follow_up":
        return (
            f"Follow-up Regarding {job_title}",
            (
                f"Dear {candidate_name},\n\n"
                f"Following up regarding the {job_title} role. Please let us "
                "know if you have any questions or updated availability.\n\n"
                "Best regards,\nHireLens HR Team"
            ),
        )
    if template_type == "shortlist_notice":
        return (
            f"Application Update — {job_title}",
            (
                f"Dear {candidate_name},\n\n"
                f"Your profile has been shortlisted for the {job_title} "
                "position. A recruiter will follow up shortly with next steps.\n\n"
                "Best regards,\nHireLens HR Team"
            ),
        )
    return (
        f"Regarding {job_title}",
        f"Dear {candidate_name},\n\n",
    )


@router.get("/api/v1/shortlisted")
def list_shortlisted_candidates(
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
    job_id: str | None = None,
    communication_status: str | None = None,
    interview_status: str | None = None,
):
    _ = current_user
    stmt = (
        select(CandidateShortlist)
        .where(CandidateShortlist.decision == "shortlisted")
        .order_by(CandidateShortlist.shortlisted_at.desc())
    )
    if job_id:
        stmt = stmt.where(CandidateShortlist.job_id == job_id)
    if communication_status:
        stmt = stmt.where(
            CandidateShortlist.communication_status == communication_status
        )
    if interview_status:
        stmt = stmt.where(
            CandidateShortlist.interview_status == interview_status
        )

    shortlists = db.scalars(stmt).all()
    if not shortlists:
        return []

    candidate_ids = list({s.candidate_id for s in shortlists})
    job_ids = list({s.job_id for s in shortlists if s.job_id})

    candidates_map = {
        c.id: c
        for c in db.scalars(
            select(Candidate).where(Candidate.id.in_(candidate_ids))
        ).all()
    }
    contacts_map = {
        ct.candidate_id: ct
        for ct in db.scalars(
            select(CandidateContact).where(
                CandidateContact.candidate_id.in_(candidate_ids)
            )
        ).all()
    }
    jobs_map = (
        {
            j.id: j
            for j in db.scalars(select(Job).where(Job.id.in_(job_ids))).all()
        }
        if job_ids
        else {}
    )

    response = []
    for s in shortlists:
        candidate = candidates_map.get(s.candidate_id)
        contact = contacts_map.get(s.candidate_id)
        job = jobs_map.get(s.job_id) if s.job_id else None
        response.append(
            {
                "shortlist_id": s.id,
                "candidate_id": s.candidate_id,
                "candidate_name": (
                    (candidate.full_name if candidate else None)
                    or (candidate.filename if candidate else s.candidate_id)
                ),
                "filename": candidate.filename if candidate else "",
                "job_id": s.job_id,
                "job_title": job.title if job else None,
                "thread_id": s.thread_id,
                "shortlisted_by": s.shortlisted_by,
                "shortlisted_at": s.shortlisted_at.isoformat(),
                "comments": s.comments,
                "communication_status": s.communication_status,
                "interview_status": s.interview_status,
                "hr_notes": s.hr_notes,
                "contact": _serialize_contact(contact),
            }
        )
    return response


@router.get("/api/v1/shortlisted/{candidate_id}/contact")
def get_shortlisted_contact(
    candidate_id: str,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    _require_shortlisted_candidate(db, candidate_id)
    contact = db.scalars(
        select(CandidateContact).where(
            CandidateContact.candidate_id == candidate_id
        )
    ).first()
    if not contact:
        raise HTTPException(
            status_code=404,
            detail="Contact record not found. Run contact extraction first.",
        )
    return _serialize_contact(contact)


@router.post("/api/v1/shortlisted/{candidate_id}/extract-contact")
def trigger_contact_extraction(
    candidate_id: str,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
    force: bool = True,
):
    candidate, _ = _require_shortlisted_candidate(db, candidate_id)
    contact = extract_and_store_contact(
        db=db,
        candidate=candidate,
        actor_id=current_user.email,
        force=force,
    )
    return _serialize_contact(contact)


@router.patch("/api/v1/shortlisted/{candidate_id}/contact")
def update_shortlisted_contact(
    candidate_id: str,
    request: ContactCorrectionRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    candidate, _ = _require_shortlisted_candidate(db, candidate_id)

    contact = db.scalars(
        select(CandidateContact).where(
            CandidateContact.candidate_id == candidate_id
        )
    ).first()
    if contact is None:
        contact = CandidateContact(
            candidate_id=candidate.id,
            extraction_status="manual_entry",
            extraction_confidence="manual",
            extracted_from_document_id=candidate.filename,
            extracted_at=datetime.now(UTC),
            manually_corrected=True,
        )
        db.add(contact)

    changed_fields: list[str] = []

    if request.email is not None:
        cleaned_email = request.email.strip()
        if cleaned_email == "":
            contact.email = None
            contact.email_verified = False
        else:
            norm_email, ok = validate_and_normalize_email(cleaned_email)
            if not ok:
                raise HTTPException(
                    status_code=422,
                    detail="Invalid email address format.",
                )
            contact.email = norm_email
        changed_fields.append("email")

    if request.phone is not None:
        cleaned_phone = request.phone.strip()
        if cleaned_phone == "":
            contact.phone = None
            contact.phone_verified = False
        else:
            norm_phone, ok = validate_and_normalize_phone(cleaned_phone)
            contact.phone = norm_phone if ok else cleaned_phone
        changed_fields.append("phone")

    if request.location is not None:
        contact.location = request.location.strip() or None
        changed_fields.append("location")

    if request.email_verified is not None:
        contact.email_verified = request.email_verified
        changed_fields.append("email_verified")

    if request.phone_verified is not None:
        contact.phone_verified = request.phone_verified
        changed_fields.append("phone_verified")

    if changed_fields:
        contact.manually_corrected = True
        if contact.extraction_status == "unavailable" and (
            contact.email or contact.phone
        ):
            contact.extraction_status = "manual_entry"

    db.add(
        EvaluationAudit(
            candidate_id=candidate_id,
            actor_id=current_user.email,
            action="contact_corrected",
            feedback=request.correction_note,
            details={"changed_fields": changed_fields},
        )
    )
    db.commit()
    db.refresh(contact)
    return _serialize_contact(contact)


@router.patch("/api/v1/shortlisted/{candidate_id}/status")
def update_shortlist_status(
    candidate_id: str,
    request: ShortlistStatusUpdateRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _, shortlist = _require_shortlisted_candidate(db, candidate_id)

    if request.communication_status is not None:
        shortlist.communication_status = request.communication_status
    if request.interview_status is not None:
        shortlist.interview_status = request.interview_status
    if request.hr_notes is not None:
        shortlist.hr_notes = request.hr_notes

    db.add(
        EvaluationAudit(
            candidate_id=candidate_id,
            actor_id=current_user.email,
            action="shortlist_status_updated",
            feedback=shortlist.hr_notes,
            details={
                "communication_status": shortlist.communication_status,
                "interview_status": shortlist.interview_status,
            },
        )
    )
    db.commit()
    db.refresh(shortlist)
    return {
        "shortlist_id": shortlist.id,
        "candidate_id": candidate_id,
        "communication_status": shortlist.communication_status,
        "interview_status": shortlist.interview_status,
        "hr_notes": shortlist.hr_notes,
    }


@router.get("/api/v1/shortlisted/{candidate_id}/communications")
def list_communications(
    candidate_id: str,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    _require_shortlisted_candidate(db, candidate_id)
    rows = db.scalars(
        select(CandidateCommunication)
        .where(CandidateCommunication.candidate_id == candidate_id)
        .order_by(CandidateCommunication.created_at.desc())
    ).all()
    return [
        {
            "id": r.id,
            "candidate_id": r.candidate_id,
            "job_id": r.job_id,
            "template_type": r.template_type,
            "channel": r.channel,
            "subject": r.subject,
            "body": r.body,
            "status": r.status,
            "consent_confirmed": r.consent_confirmed,
            "created_by": r.created_by,
            "sent_at": r.sent_at.isoformat() if r.sent_at else None,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/api/v1/shortlisted/{candidate_id}/communications")
def create_communication(
    candidate_id: str,
    request: CommunicationCreateRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    candidate, shortlist = _require_shortlisted_candidate(db, candidate_id)

    if request.authorize_send and not request.consent_confirmed:
        raise HTTPException(
            status_code=422,
            detail=(
                "Candidate communication consent must be confirmed before "
                "authorizing send."
            ),
        )

    job_id = request.job_id or shortlist.job_id
    job = db.get(Job, job_id) if job_id else None
    job_title = job.title if job else "Open Position"
    candidate_name = candidate.full_name or candidate.filename

    default_subject, default_body = _build_communication_template(
        template_type=request.template_type,
        candidate_name=candidate_name,
        job_title=job_title,
    )

    subject = (request.subject or default_subject).strip()
    body = (request.body or default_body).strip()
    status = "authorized" if request.authorize_send else "draft"

    comm = CandidateCommunication(
        candidate_id=candidate_id,
        job_id=job_id,
        template_type=request.template_type,
        channel=request.channel,
        subject=subject,
        body=body,
        status=status,
        consent_confirmed=request.consent_confirmed,
        created_by=current_user.email,
        sent_at=datetime.now(UTC) if request.authorize_send else None,
    )
    db.add(comm)

    if request.authorize_send and shortlist.communication_status == "not_contacted":
        shortlist.communication_status = "contacted"

    db.add(
        EvaluationAudit(
            candidate_id=candidate_id,
            actor_id=current_user.email,
            action="communication_prepared",
            feedback=f"{request.template_type} ({status})",
            details={"subject": subject, "status": status},
        )
    )
    db.commit()
    db.refresh(comm)

    return {
        "id": comm.id,
        "candidate_id": comm.candidate_id,
        "job_id": comm.job_id,
        "template_type": comm.template_type,
        "channel": comm.channel,
        "subject": comm.subject,
        "body": comm.body,
        "status": comm.status,
        "consent_confirmed": comm.consent_confirmed,
        "created_by": comm.created_by,
        "sent_at": comm.sent_at.isoformat() if comm.sent_at else None,
        "created_at": comm.created_at.isoformat(),
    }


@router.get("/api/v1/shortlisted/{candidate_id}/interviews")
def list_candidate_interviews(
    candidate_id: str,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    _require_shortlisted_candidate(db, candidate_id)
    rows = db.scalars(
        select(CandidateInterview)
        .where(CandidateInterview.candidate_id == candidate_id)
        .order_by(CandidateInterview.scheduled_at.asc())
    ).all()
    return [
        {
            "id": r.id,
            "candidate_id": r.candidate_id,
            "job_id": r.job_id,
            "scheduled_at": r.scheduled_at.isoformat(),
            "mode": r.mode,
            "interviewer": r.interviewer,
            "meeting_link": r.meeting_link,
            "status": r.status,
            "feedback": r.feedback,
            "next_action": r.next_action,
            "created_by": r.created_by,
            "created_at": r.created_at.isoformat(),
            "updated_at": r.updated_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/api/v1/shortlisted/{candidate_id}/interviews")
def schedule_interview(
    candidate_id: str,
    request: InterviewCreateRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _, shortlist = _require_shortlisted_candidate(db, candidate_id)
    job_id = request.job_id or shortlist.job_id

    interview = CandidateInterview(
        candidate_id=candidate_id,
        job_id=job_id,
        scheduled_at=request.scheduled_at,
        mode=request.mode,
        interviewer=request.interviewer.strip(),
        meeting_link=request.meeting_link.strip() if request.meeting_link else None,
        status="scheduled",
        feedback=request.feedback.strip(),
        next_action=request.next_action.strip(),
        created_by=current_user.email,
    )
    db.add(interview)
    shortlist.interview_status = "scheduled"

    db.add(
        EvaluationAudit(
            candidate_id=candidate_id,
            actor_id=current_user.email,
            action="interview_scheduled",
            feedback=f"{request.mode} interview with {interview.interviewer}",
            details={
                "scheduled_at": request.scheduled_at.isoformat(),
                "mode": request.mode,
            },
        )
    )
    db.commit()
    db.refresh(interview)
    return {
        "id": interview.id,
        "candidate_id": interview.candidate_id,
        "job_id": interview.job_id,
        "scheduled_at": interview.scheduled_at.isoformat(),
        "mode": interview.mode,
        "interviewer": interview.interviewer,
        "meeting_link": interview.meeting_link,
        "status": interview.status,
        "feedback": interview.feedback,
        "next_action": interview.next_action,
        "created_by": interview.created_by,
        "created_at": interview.created_at.isoformat(),
        "updated_at": interview.updated_at.isoformat(),
    }


@router.patch("/api/v1/shortlisted/{candidate_id}/interviews/{interview_id}")
def update_interview(
    candidate_id: str,
    interview_id: str,
    request: InterviewUpdateRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _, shortlist = _require_shortlisted_candidate(db, candidate_id)
    interview = db.get(CandidateInterview, interview_id)
    if not interview or interview.candidate_id != candidate_id:
        raise HTTPException(status_code=404, detail="Interview not found.")

    if request.scheduled_at is not None:
        interview.scheduled_at = request.scheduled_at
    if request.mode is not None:
        interview.mode = request.mode
    if request.interviewer is not None:
        interview.interviewer = request.interviewer.strip()
    if request.meeting_link is not None:
        interview.meeting_link = request.meeting_link.strip() or None
    if request.status is not None:
        interview.status = request.status
        shortlist.interview_status = request.status
    if request.feedback is not None:
        interview.feedback = request.feedback.strip()
    if request.next_action is not None:
        interview.next_action = request.next_action.strip()

    db.add(
        EvaluationAudit(
            candidate_id=candidate_id,
            actor_id=current_user.email,
            action="interview_updated",
            feedback=interview.feedback,
            details={"interview_id": interview.id, "status": interview.status},
        )
    )
    db.commit()
    db.refresh(interview)
    return {
        "id": interview.id,
        "candidate_id": interview.candidate_id,
        "job_id": interview.job_id,
        "scheduled_at": interview.scheduled_at.isoformat(),
        "mode": interview.mode,
        "interviewer": interview.interviewer,
        "meeting_link": interview.meeting_link,
        "status": interview.status,
        "feedback": interview.feedback,
        "next_action": interview.next_action,
        "created_by": interview.created_by,
        "created_at": interview.created_at.isoformat(),
        "updated_at": interview.updated_at.isoformat(),
    }


@router.get("/api/v1/shortlisted/{candidate_id}/history")
def get_shortlisted_history(
    candidate_id: str,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    _require_shortlisted_candidate(db, candidate_id)

    audits = db.scalars(
        select(EvaluationAudit)
        .where(EvaluationAudit.candidate_id == candidate_id)
        .order_by(EvaluationAudit.created_at.desc())
    ).all()
    comms = db.scalars(
        select(CandidateCommunication)
        .where(CandidateCommunication.candidate_id == candidate_id)
        .order_by(CandidateCommunication.created_at.desc())
    ).all()
    interviews = db.scalars(
        select(CandidateInterview)
        .where(CandidateInterview.candidate_id == candidate_id)
        .order_by(CandidateInterview.scheduled_at.desc())
    ).all()

    return {
        "candidate_id": candidate_id,
        "audit": [
            {
                "audit_id": a.id,
                "action": a.action,
                "actor_id": a.actor_id,
                "feedback": a.feedback,
                "details": a.details,
                "created_at": a.created_at.isoformat(),
            }
            for a in audits
        ],
        "communications": [
            {
                "id": c.id,
                "template_type": c.template_type,
                "subject": c.subject,
                "status": c.status,
                "consent_confirmed": c.consent_confirmed,
                "created_at": c.created_at.isoformat(),
            }
            for c in comms
        ],
        "interviews": [
            {
                "id": i.id,
                "scheduled_at": i.scheduled_at.isoformat(),
                "mode": i.mode,
                "interviewer": i.interviewer,
                "status": i.status,
                "feedback": i.feedback,
                "next_action": i.next_action,
            }
            for i in interviews
        ],
    }


@router.get("/api/v1/interviews")
def list_all_interviews(
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
    status: str | None = None,
):
    _ = current_user
    stmt = select(CandidateInterview).order_by(
        CandidateInterview.scheduled_at.asc()
    )
    if status:
        stmt = stmt.where(CandidateInterview.status == status)
    interviews = db.scalars(stmt).all()
    if not interviews:
        return []

    candidate_ids = list({i.candidate_id for i in interviews})
    job_ids = list({i.job_id for i in interviews if i.job_id})
    candidates_map = {
        c.id: c
        for c in db.scalars(
            select(Candidate).where(Candidate.id.in_(candidate_ids))
        ).all()
    }
    jobs_map = (
        {
            j.id: j
            for j in db.scalars(select(Job).where(Job.id.in_(job_ids))).all()
        }
        if job_ids
        else {}
    )

    return [
        {
            "id": i.id,
            "candidate_id": i.candidate_id,
            "candidate_name": (
                (candidates_map[i.candidate_id].full_name)
                or candidates_map[i.candidate_id].filename
            )
            if i.candidate_id in candidates_map
            else i.candidate_id,
            "filename": (
                candidates_map[i.candidate_id].filename
                if i.candidate_id in candidates_map
                else ""
            ),
            "job_id": i.job_id,
            "job_title": jobs_map[i.job_id].title
            if i.job_id and i.job_id in jobs_map
            else None,
            "scheduled_at": i.scheduled_at.isoformat(),
            "mode": i.mode,
            "interviewer": i.interviewer,
            "meeting_link": i.meeting_link,
            "status": i.status,
            "feedback": i.feedback,
            "next_action": i.next_action,
            "created_by": i.created_by,
            "created_at": i.created_at.isoformat(),
            "updated_at": i.updated_at.isoformat(),
        }
        for i in interviews
    ]
