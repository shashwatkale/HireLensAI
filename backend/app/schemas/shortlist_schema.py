from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

ShortlistDecision = Literal["shortlisted", "rejected", "pending"]

CommunicationStatus = Literal[
    "not_contacted",
    "contacted",
    "response_received",
    "no_response",
    "follow_up_required",
]

InterviewStatus = Literal[
    "not_scheduled",
    "scheduled",
    "completed",
    "rescheduled",
    "cancelled",
]

CommunicationTemplateType = Literal[
    "interview_invite",
    "follow_up",
    "shortlist_notice",
    "custom",
]

InterviewMode = Literal["video", "phone", "onsite"]


class ShortlistRequest(BaseModel):
    job_id: str | None = None
    thread_id: str | None = None
    comments: str = Field(default="", max_length=2000)


class ContactCorrectionRequest(BaseModel):
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    email_verified: bool | None = None
    phone_verified: bool | None = None
    correction_note: str = Field(default="", max_length=1000)


class ShortlistStatusUpdateRequest(BaseModel):
    communication_status: CommunicationStatus | None = None
    interview_status: InterviewStatus | None = None
    hr_notes: str | None = Field(default=None, max_length=5000)


class CommunicationCreateRequest(BaseModel):
    job_id: str | None = None
    template_type: CommunicationTemplateType = "interview_invite"
    channel: str = Field(default="email", max_length=30)
    subject: str | None = Field(default=None, max_length=255)
    body: str | None = Field(default=None, max_length=10000)
    consent_confirmed: bool = False
    authorize_send: bool = False


class InterviewCreateRequest(BaseModel):
    job_id: str | None = None
    scheduled_at: datetime
    mode: InterviewMode = "video"
    interviewer: str = Field(min_length=2, max_length=150)
    meeting_link: str | None = Field(default=None, max_length=500)
    feedback: str = Field(default="", max_length=5000)
    next_action: str = Field(default="", max_length=255)


class InterviewUpdateRequest(BaseModel):
    scheduled_at: datetime | None = None
    mode: InterviewMode | None = None
    interviewer: str | None = Field(default=None, max_length=150)
    meeting_link: str | None = Field(default=None, max_length=500)
    status: Literal["scheduled", "completed", "rescheduled", "cancelled"] | None = None
    feedback: str | None = Field(default=None, max_length=5000)
    next_action: str | None = Field(default=None, max_length=255)
