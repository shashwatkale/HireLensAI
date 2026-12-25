from pydantic import BaseModel, Field


class SkillRequirement(BaseModel):
    name: str
    aliases: list[str] = Field(default_factory=list)
    importance: str = "required"


class JobCriteria(BaseModel):
    job_title: str
    role_summary: str
    required_skills: list[SkillRequirement] = Field(default_factory=list)
    preferred_skills: list[SkillRequirement] = Field(default_factory=list)
    responsibilities: list[str] = Field(default_factory=list)
    tools_and_technologies: list[str] = Field(default_factory=list)
    education_requirements: list[str] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    minimum_experience_years: float | None = None
    # Experience is a preference unless HR explicitly confirms
    # that it is a genuine, job-related minimum requirement.
    experience_is_strict: bool = False
    extraction_notes: list[str] = Field(default_factory=list)
