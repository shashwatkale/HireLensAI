from pydantic import BaseModel, Field


class WorkExperience(BaseModel):
    job_title: str | None = None
    company: str | None = None
    duration: str | None = None
    description: str = ""


class Project(BaseModel):
    name: str
    description: str = ""
    technologies: list[str] = Field(default_factory=list)


class Education(BaseModel):
    degree: str | None = None
    institution: str | None = None
    graduation_year: str | None = None


class CandidateProfile(BaseModel):
    candidate_id: str
    filename: str
    full_name: str | None = None
    headline: str | None = None
    professional_summary: str = ""
    skills: list[str] = Field(default_factory=list)
    experience_years: float | None = None
    work_experience: list[WorkExperience] = Field(default_factory=list)
    projects: list[Project] = Field(default_factory=list)
    education: list[Education] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    extraction_warnings: list[str] = Field(default_factory=list)
