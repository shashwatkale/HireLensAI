export interface HealthResponse {
  status: string;
  application: string;
}

export interface CandidateSummary {
  candidate_id: string;
  filename: string;
  full_name?: string | null;
  headline?: string | null;
  skills: string[];
  experience_years: number | null;
  status: string;
  shortlist_decision?: ShortlistDecision;
  created_at?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export interface ResumeUploadResultItem {
  candidate_id?: string;
  filename: string;
  skills?: string[];
  experience_years?: number | null;
  projects_count?: number;
  chunks_created?: number;
  chunks_indexed?: number;
  status: string;
  error?: string;
}

export interface ResumeUploadResponse {
  total_uploaded: number;
  successful: number;
  failed: number;
  results: ResumeUploadResultItem[];
}

export interface CandidateChunkSearchResult {
  score: number;
  candidate_id: string;
  section: string | null;
  page_number: number | null;
  text: string;
}

export interface CandidateSearchResponse {
  query: string;
  results: CandidateChunkSearchResult[];
}

export interface SkillRequirement {
  name: string;
  aliases: string[];
  importance: string;
}

export interface JobCriteria {
  job_title: string;
  role_summary: string;
  required_skills: SkillRequirement[];
  preferred_skills: SkillRequirement[];
  responsibilities: string[];
  tools_and_technologies: string[];
  education_requirements: string[];
  certifications: string[];
  minimum_experience_years: number | null;
  experience_is_strict: boolean;
  extraction_notes: string[];
}

export interface AnalyzeJobResponse {
  status: string;
  criteria: JobCriteria;
}

export interface EvidenceSnippet {
  evidence_id: string;
  text: string;
  section: string | null;
  page_number: number | null;
  rerank_score: number;
}

export interface RetrievedCandidate {
  candidate_id: string;
  filename: string;
  retrieval_score: number;
  evidence: EvidenceSnippet[];
}

export interface JobSearchResponse {
  status: string;
  job_criteria: JobCriteria;
  candidate_count: number;
  candidates: RetrievedCandidate[];
  ranking_note: string;
}

export type EvidenceStatus =
  | "demonstrated"
  | "partially_demonstrated"
  | "not_demonstrated"
  | "unverified";

export interface EvidenceCitation {
  evidence_id: string;
  quote: string;
  section: string | null;
  page_number: number | null;
}

export interface CriterionAssessment {
  criterion_id: string;
  criterion_name: string;
  category: "required" | "preferred";
  status: EvidenceStatus;
  score: number;
  evidence: EvidenceCitation[];
  explanation: string;
}

export interface CandidateEvaluation {
  candidate_id: string;
  filename: string;
  criterion_assessments: CriterionAssessment[];
  evidence_match_score: number;
  demonstrated_count: number;
  partially_demonstrated_count: number;
  not_demonstrated_count: number;
  unverified_count: number;
  review_notes: string[];
}

export interface CriteriaApprovalPayload {
  approved: boolean;
  edited_criteria: JobCriteria | null;
  comments: string;
}

export interface HumanReviewDecisionPayload {
  action: "approve_report" | "request_more_evidence" | "reject_report";
  comments: string;
  shortlist_candidate_ids?: string[];
}

export interface WorkflowInterrupt {
  value: {
    type: "criteria_approval" | "candidate_review" | string;
    message?: string;
    criteria?: JobCriteria;
    instructions?: string;
    evaluations?: CandidateEvaluation[];
    validation_errors?: string[];
    actions?: string[];
  };
}

export interface WorkflowRunResponse {
  thread_id: string;
  status: string;
  interrupts?: WorkflowInterrupt[];
  report?: Record<string, unknown> | null;
  evaluations?: CandidateEvaluation[] | null;
  validation_errors?: string[];
}

export interface WorkflowStateSnapshot {
  thread_id: string;
  status: string;
  next_nodes: string[];
  state: {
    job_description?: string;
    candidate_ids?: string[] | null;
    top_k?: number;
    job_criteria?: JobCriteria;
    criteria_approved?: boolean;
    criteria_comments?: string;
    retrieved_candidates?: RetrievedCandidate[];
    evaluations?: CandidateEvaluation[];
    validation_passed?: boolean;
    validation_errors?: string[];
    human_review_decision?: HumanReviewDecisionPayload;
    review_comments?: string;
    evidence_refresh_count?: number;
    final_report?: Record<string, unknown>;
    workflow_status?: string;
  };
}

export interface ScorecardCriterion {
  criterion_id: string;
  criterion_name: string;
  status: EvidenceStatus;
  score: number;
  explanation: string;
  evidence: EvidenceCitation[];
}

export interface CandidateScorecard {
  candidate_id: string;
  filename: string;
  evidence_match_score: number;
  required_criteria: ScorecardCriterion[];
  preferred_criteria: ScorecardCriterion[];
  summary: {
    demonstrated: number;
    partially_demonstrated: number;
    not_demonstrated: number;
    unverified: number;
  };
  review_notes: string[];
}

export interface ComparisonCandidateRow {
  candidate_id: string;
  filename: string;
  evidence_match_score: number;
  demonstrated: number;
  partially_demonstrated: number;
  not_demonstrated: number;
  unverified: number;
}

export interface ComparisonReport {
  candidate_count: number;
  scorecards: CandidateScorecard[];
  comparison: ComparisonCandidateRow[];
  scoring_note: string;
}

export interface ComparisonResponse {
  thread_id: string;
  status: string | null;
  comparison: ComparisonReport;
}

export interface AuditFeedbackRequest {
  candidate_id?: string | null;
  action: string;
  feedback?: string;
  details?: Record<string, unknown>;
}

export interface AuditRecordResponse {
  status: string;
  audit_id: string;
  thread_id: string;
  action: string;
}

export interface AuditHistoryEntry {
  audit_id: string;
  candidate_id: string | null;
  actor_id: string;
  action: string;
  feedback: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AuditHistoryResponse {
  thread_id: string;
  count: number;
  history: AuditHistoryEntry[];
}

export type ShortlistDecision = "shortlisted" | "rejected" | "pending";

export type CommunicationStatus =
  | "not_contacted"
  | "contacted"
  | "response_received"
  | "no_response"
  | "follow_up_required";

export type InterviewStatus =
  | "not_scheduled"
  | "scheduled"
  | "completed"
  | "rescheduled"
  | "cancelled";

export type InterviewMode = "video" | "phone" | "onsite";

export type CommunicationTemplateType =
  | "interview_invite"
  | "follow_up"
  | "shortlist_notice"
  | "custom";

export interface JobRecord {
  id: string;
  title: string;
  description: string;
  criteria: JobCriteria;
  status: "active" | "paused" | "closed";
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface WorkflowRunSummary {
  thread_id: string;
  job_id: string | null;
  job_title: string;
  status: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CandidateEducationItem {
  degree?: string | null;
  institution?: string | null;
  graduation_year?: string | null;
}

export interface CandidateWorkExperienceItem {
  job_title?: string | null;
  company?: string | null;
  duration?: string | null;
  description?: string;
}

export interface CandidateProfileDetail {
  skills?: string[];
  experience_years?: number | null;
  professional_summary?: string;
  work_experience?: CandidateWorkExperienceItem[];
  projects?: Array<{
    name?: string;
    description?: string;
    technologies?: string[];
  }>;
  education?: Array<string | CandidateEducationItem>;
  certifications?: string[];
  [key: string]: unknown;
}

export interface CandidateShortlistSummary {
  shortlist_id: string;
  job_id: string | null;
  thread_id: string | null;
  decision: ShortlistDecision;
  shortlisted_by: string;
  comments: string;
  communication_status: CommunicationStatus;
  interview_status: InterviewStatus;
  shortlisted_at: string;
}

export interface CandidateDetailResponse {
  candidate_id: string;
  filename: string;
  full_name: string | null;
  headline: string | null;
  processing_status: string;
  created_at: string;
  profile: CandidateProfileDetail;
  shortlists: CandidateShortlistSummary[];
}

export interface ShortlistActionResponse {
  status: ShortlistDecision;
  shortlist_id: string;
  candidate_id: string;
  job_id: string | null;
  shortlisted_by?: string;
  shortlisted_at?: string;
  contact_extraction_status?: string;
}

export interface CandidateContactRecord {
  id: string;
  candidate_id: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  original_email: string | null;
  original_phone: string | null;
  original_location: string | null;
  email_verified: boolean;
  phone_verified: boolean;
  extraction_status: string;
  extraction_confidence: string;
  extracted_from_document_id: string | null;
  extracted_at: string | null;
  manually_corrected: boolean;
  updated_at: string;
}

export interface ShortlistedCandidateItem {
  shortlist_id: string;
  candidate_id: string;
  candidate_name: string;
  filename: string;
  job_id: string | null;
  job_title: string | null;
  thread_id: string | null;
  shortlisted_by: string;
  shortlisted_at: string;
  comments: string;
  communication_status: CommunicationStatus;
  interview_status: InterviewStatus;
  hr_notes: string;
  contact: CandidateContactRecord | null;
}

export interface CandidateCommunicationRecord {
  id: string;
  candidate_id: string;
  job_id: string | null;
  template_type: CommunicationTemplateType;
  channel: string;
  subject: string;
  body: string;
  status: string;
  consent_confirmed: boolean;
  created_by: string;
  sent_at: string | null;
  created_at: string;
}

export interface CandidateInterviewRecord {
  id: string;
  candidate_id: string;
  candidate_name?: string;
  filename?: string;
  job_id: string | null;
  job_title?: string | null;
  scheduled_at: string;
  mode: InterviewMode;
  interviewer: string;
  meeting_link: string | null;
  status: InterviewStatus;
  feedback: string;
  next_action: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ShortlistedHistoryResponse {
  candidate_id: string;
  audit: Array<{
    audit_id: string;
    action: string;
    actor_id: string;
    feedback: string;
    details: Record<string, unknown>;
    created_at: string;
  }>;
  communications: Array<{
    id: string;
    template_type: string;
    subject: string;
    status: string;
    consent_confirmed: boolean;
    created_at: string;
  }>;
  interviews: Array<{
    id: string;
    scheduled_at: string;
    mode: string;
    interviewer: string;
    status: string;
    feedback: string;
    next_action: string;
  }>;
}

export interface AnalyticsOverviewResponse {
  total_resumes_processed: number;
  active_jobs: number;
  candidates_pending_review: number;
  shortlisted_candidates: number;
  contacts_extracted: number;
  interviews_scheduled: number;
  evaluated_candidates: number;
  funnel: Array<{ stage: string; count: number }>;
  workflow_status_distribution: Array<{ status: string; count: number }>;
}
