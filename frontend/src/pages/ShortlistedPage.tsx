import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarPlus,
  CheckCircle2,
  Edit3,
  History,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { getApiErrorMessage } from "../api/client";
import { listJobs } from "../api/jobs";
import {
  createCandidateCommunication,
  extractShortlistedContact,
  getShortlistedHistory,
  listCandidateCommunications,
  listShortlistedCandidates,
  scheduleInterview,
  updateShortlistedContact,
  updateShortlistStatus,
} from "../api/shortlisted";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import PageHeader from "../components/ui/PageHeader";
import StatusBadge from "../components/ui/StatusBadge";
import { formatDateTime } from "../lib/formatters";
import type {
  CommunicationStatus,
  CommunicationTemplateType,
  InterviewMode,
  InterviewStatus,
  ShortlistedCandidateItem,
} from "../types/api";

const COMM_STATUS_OPTIONS: CommunicationStatus[] = [
  "not_contacted",
  "contacted",
  "response_received",
  "no_response",
  "follow_up_required",
];

const INTERVIEW_STATUS_OPTIONS: InterviewStatus[] = [
  "not_scheduled",
  "scheduled",
  "completed",
  "rescheduled",
  "cancelled",
];

function ShortlistedDetailDrawer({
  item,
}: {
  item: ShortlistedCandidateItem;
}) {
  const queryClient = useQueryClient();
  const candidateId = item.candidate_id;

  const [editOpen, setEditOpen] = useState(false);
  const [emailInput, setEmailInput] = useState(item.contact?.email ?? "");
  const [phoneInput, setPhoneInput] = useState(item.contact?.phone ?? "");
  const [locationInput, setLocationInput] = useState(
    item.contact?.location ?? "",
  );
  const [emailVerified, setEmailVerified] = useState(
    item.contact?.email_verified ?? false,
  );
  const [phoneVerified, setPhoneVerified] = useState(
    item.contact?.phone_verified ?? false,
  );
  const [correctionNote, setCorrectionNote] = useState("");

  const [commStatus, setCommStatus] = useState<CommunicationStatus>(
    item.communication_status,
  );
  const [interviewStatus, setInterviewStatus] = useState<InterviewStatus>(
    item.interview_status,
  );
  const [hrNotes, setHrNotes] = useState(item.hr_notes);

  const [templateType, setTemplateType] =
    useState<CommunicationTemplateType>("interview_invite");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [scheduledAt, setScheduledAt] = useState("");
  const [mode, setMode] = useState<InterviewMode>("video");
  const [interviewer, setInterviewer] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [nextAction, setNextAction] = useState("");

  const historyQuery = useQuery({
    queryKey: ["shortlisted-history", candidateId],
    queryFn: () => getShortlistedHistory(candidateId),
  });

  const commsQuery = useQuery({
    queryKey: ["shortlisted-comms", candidateId],
    queryFn: () => listCandidateCommunications(candidateId),
  });

  const refreshQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["shortlisted"] });
    queryClient.invalidateQueries({
      queryKey: ["shortlisted-history", candidateId],
    });
    queryClient.invalidateQueries({
      queryKey: ["shortlisted-comms", candidateId],
    });
    queryClient.invalidateQueries({ queryKey: ["interviews"] });
    queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
  };

  const extractMutation = useMutation({
    mutationFn: () => extractShortlistedContact(candidateId, true),
    onSuccess: (contact) => {
      setEmailInput(contact.email ?? "");
      setPhoneInput(contact.phone ?? "");
      setLocationInput(contact.location ?? "");
      setEmailVerified(contact.email_verified);
      setPhoneVerified(contact.phone_verified);
      refreshQueries();
    },
  });

  const correctMutation = useMutation({
    mutationFn: () =>
      updateShortlistedContact(candidateId, {
        email: emailInput.trim() || null,
        phone: phoneInput.trim() || null,
        location: locationInput.trim() || null,
        email_verified: emailVerified,
        phone_verified: phoneVerified,
        correction_note: correctionNote.trim(),
      }),
    onSuccess: () => {
      setEditOpen(false);
      setCorrectionNote("");
      refreshQueries();
    },
  });

  const statusMutation = useMutation({
    mutationFn: () =>
      updateShortlistStatus(candidateId, {
        communication_status: commStatus,
        interview_status: interviewStatus,
        hr_notes: hrNotes,
      }),
    onSuccess: refreshQueries,
  });

  const commMutation = useMutation({
    mutationFn: (authorizeSend: boolean) =>
      createCandidateCommunication(candidateId, {
        job_id: item.job_id,
        template_type: templateType,
        channel: "email",
        subject: subject.trim() || undefined,
        body: body.trim() || undefined,
        consent_confirmed: consentConfirmed,
        authorize_send: authorizeSend,
      }),
    onSuccess: () => {
      setSubject("");
      setBody("");
      refreshQueries();
    },
  });

  const interviewMutation = useMutation({
    mutationFn: () =>
      scheduleInterview(candidateId, {
        job_id: item.job_id,
        scheduled_at: new Date(scheduledAt).toISOString(),
        mode,
        interviewer: interviewer.trim(),
        meeting_link: meetingLink.trim() || undefined,
        next_action: nextAction.trim(),
      }),
    onSuccess: () => {
      setScheduledAt("");
      setInterviewer("");
      setMeetingLink("");
      setNextAction("");
      refreshQueries();
    },
  });

  const contact = item.contact;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              {item.candidate_name}
            </h3>
            <StatusBadge
              status={contact?.extraction_status ?? "pending"}
              label={`Contact: ${(contact?.extraction_status ?? "pending").replaceAll("_", " ")}`}
            />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Resume: {item.filename} · Shortlisted by {item.shortlisted_by} on{" "}
            {formatDateTime(item.shortlisted_at)}
            {item.job_title ? ` · Job: ${item.job_title}` : ""}
          </p>
        </div>

        <Link
          to={`/candidates/${item.candidate_id}${
            item.thread_id ? `?threadId=${encodeURIComponent(item.thread_id)}` : ""
          }`}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Inspect Evidence Profile
        </Link>
      </div>

      {/* Contact Extraction & Verification Panel */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              Shortlisted Candidate Contact Details
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Source: {contact?.extracted_from_document_id ?? item.filename}
              {contact?.extracted_at
                ? ` · Extracted ${formatDateTime(contact.extracted_at)}`
                : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => extractMutation.mutate()}
              disabled={extractMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {extractMutation.isPending ? (
                <LoaderCircle size={13} className="animate-spin" />
              ) : (
                <RefreshCw size={13} />
              )}
              Re-extract
            </button>
            <button
              type="button"
              onClick={() => setEditOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Edit3 size={13} />
              {editOpen ? "Cancel Edit" : "Verify / Correct"}
            </button>
          </div>
        </div>

        {extractMutation.isError && (
          <div className="mt-3">
            <ErrorState message={getApiErrorMessage(extractMutation.error)} />
          </div>
        )}

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1 font-medium">
                <Mail size={12} /> Email
              </span>
              {contact?.email_verified && (
                <span className="inline-flex items-center gap-0.5 font-medium text-emerald-700">
                  <ShieldCheck size={12} /> Verified
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs font-semibold text-slate-900">
              {contact?.email || "Unavailable"}
            </p>
            {contact?.manually_corrected && contact.original_email && (
              <p className="mt-1 truncate text-[11px] text-slate-400">
                Original: {contact.original_email}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1 font-medium">
                <Phone size={12} /> Phone
              </span>
              {contact?.phone_verified && (
                <span className="inline-flex items-center gap-0.5 font-medium text-emerald-700">
                  <ShieldCheck size={12} /> Verified
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs font-semibold text-slate-900">
              {contact?.phone || "Unavailable"}
            </p>
            {contact?.manually_corrected && contact.original_phone && (
              <p className="mt-1 truncate text-[11px] text-slate-400">
                Original: {contact.original_phone}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1 font-medium">
                <MapPin size={12} /> Location
              </span>
              {contact?.manually_corrected && (
                <span className="text-[11px] font-medium text-amber-700">
                  HR edited
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs font-semibold text-slate-900">
              {contact?.location || "Unavailable"}
            </p>
            {contact?.manually_corrected && contact.original_location && (
              <p className="mt-1 truncate text-[11px] text-slate-400">
                Original: {contact.original_location}
              </p>
            )}
          </div>
        </div>

        {editOpen && (
          <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-white p-3.5">
            <p className="text-xs font-medium text-slate-700">
              HR corrections preserve the original AI-extracted values in
              PostgreSQL audit history.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  Email
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                />
                <label className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={emailVerified}
                    onChange={(e) => setEmailVerified(e.target.checked)}
                  />
                  Email verified
                </label>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  Phone
                </label>
                <input
                  type="text"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                />
                <label className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={phoneVerified}
                    onChange={(e) => setPhoneVerified(e.target.checked)}
                  />
                  Phone verified
                </label>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  Location
                </label>
                <input
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <input
              type="text"
              value={correctionNote}
              onChange={(e) => setCorrectionNote(e.target.value)}
              placeholder="Audit reason for verification or correction..."
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
            />
            {correctMutation.isError && (
              <ErrorState message={getApiErrorMessage(correctMutation.error)} />
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => correctMutation.mutate()}
                disabled={correctMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 size={13} />
                {correctMutation.isPending ? "Saving..." : "Save Contact"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pipeline Status & HR Notes */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
          Outreach &amp; Pipeline Tracking
        </h4>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-600">
              Communication Status
            </label>
            <select
              value={commStatus}
              onChange={(e) =>
                setCommStatus(e.target.value as CommunicationStatus)
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
            >
              {COMM_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600">
              Interview Status
            </label>
            <select
              value={interviewStatus}
              onChange={(e) =>
                setInterviewStatus(e.target.value as InterviewStatus)
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
            >
              {INTERVIEW_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
        </div>
        <textarea
          rows={2}
          value={hrNotes}
          onChange={(e) => setHrNotes(e.target.value)}
          placeholder="Internal HR notes for outreach or scheduling..."
          className="mt-3 w-full rounded-lg border border-slate-200 p-2.5 text-xs outline-none focus:border-blue-500"
        />
        <div className="mt-2.5 flex justify-end">
          <button
            type="button"
            onClick={() => statusMutation.mutate()}
            disabled={statusMutation.isPending}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {statusMutation.isPending ? "Updating..." : "Update Status & Notes"}
          </button>
        </div>
      </div>

      {/* Communication Drafts & Schedule Interview */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Communication Preparation
          </h4>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Messages remain drafts until explicit consent and HR authorization.
          </p>

          <div className="mt-3 space-y-2.5">
            <select
              value={templateType}
              onChange={(e) =>
                setTemplateType(e.target.value as CommunicationTemplateType)
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
            >
              <option value="interview_invite">Interview Invitation</option>
              <option value="follow_up">Follow-up Draft</option>
              <option value="shortlist_notice">Shortlist Notice</option>
              <option value="custom">Custom Message</option>
            </select>

            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Optional custom subject (uses template if blank)"
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
            />
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Optional custom body (uses template if blank)..."
              className="w-full rounded-lg border border-slate-200 p-2 text-xs outline-none focus:border-blue-500"
            />

            <label className="flex items-center gap-2 text-[11px] text-slate-600">
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
              />
              Candidate communication consent verified
            </label>

            {commMutation.isError && (
              <ErrorState message={getApiErrorMessage(commMutation.error)} />
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => commMutation.mutate(false)}
                disabled={commMutation.isPending}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => commMutation.mutate(true)}
                disabled={commMutation.isPending || !consentConfirmed}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={12} />
                Authorize Outreach
              </button>
            </div>

            {(commsQuery.data ?? []).length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                {commsQuery.data!.slice(0, 4).map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="truncate font-medium text-slate-800">
                      {c.subject}
                    </span>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Schedule Interview
          </h4>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Create an interview slot tracked on the Interviews calendar.
          </p>

          <div className="mt-3 space-y-2.5">
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as InterviewMode)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
              >
                <option value="video">Video Call</option>
                <option value="phone">Phone Screen</option>
                <option value="onsite">Onsite</option>
              </select>
              <input
                type="text"
                value={interviewer}
                onChange={(e) => setInterviewer(e.target.value)}
                placeholder="Interviewer name"
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
              />
            </div>
            <input
              type="text"
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              placeholder="Meeting link or room (optional)"
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
            />
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="Next action (e.g. Technical architecture round)"
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
            />
            {interviewMutation.isError && (
              <ErrorState
                message={getApiErrorMessage(interviewMutation.error)}
              />
            )}
            <button
              type="button"
              onClick={() => interviewMutation.mutate()}
              disabled={
                interviewMutation.isPending ||
                !scheduledAt ||
                interviewer.trim().length < 2
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CalendarPlus size={13} />
              {interviewMutation.isPending
                ? "Scheduling..."
                : "Schedule Interview"}
            </button>
          </div>
        </div>
      </div>

      {/* Audit & Timeline */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <History size={15} className="text-slate-500" />
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Shortlist &amp; Contact Audit Trail
          </h4>
        </div>
        {historyQuery.isLoading ? (
          <LoadingSpinner label="Loading timeline..." />
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {(historyQuery.data?.audit ?? []).map((entry) => (
              <li
                key={entry.audit_id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <StatusBadge status={entry.action} />
                  <span className="text-slate-700">
                    {entry.feedback || "Action recorded"}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {entry.actor_id} · {formatDateTime(entry.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function ShortlistedPage() {
  const [jobFilter, setJobFilter] = useState("");
  const [commFilter, setCommFilter] = useState("");
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(
    null,
  );

  const jobsQuery = useQuery({
    queryKey: ["jobs"],
    queryFn: listJobs,
  });

  const shortlistedQuery = useQuery({
    queryKey: ["shortlisted", jobFilter, commFilter],
    queryFn: () =>
      listShortlistedCandidates({
        job_id: jobFilter || undefined,
        communication_status: commFilter || undefined,
      }),
  });

  const items = shortlistedQuery.data ?? [];
  const selectedItem =
    items.find((i) => i.candidate_id === selectedCandidateId) ?? items[0] ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shortlisted Candidates"
        description="Manage extracted contacts, HR verification, outreach drafts, and interview scheduling for HR-shortlisted candidates."
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <select
          aria-label="Filter by job"
          value={jobFilter}
          onChange={(e) => setJobFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="">All Jobs</option>
          {(jobsQuery.data ?? []).map((job) => (
            <option key={job.id} value={job.id}>
              {job.title}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by communication status"
          value={commFilter}
          onChange={(e) => setCommFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500"
        >
          <option value="">All Communication Statuses</option>
          {COMM_STATUS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </div>

      {shortlistedQuery.isLoading ? (
        <LoadingSpinner label="Loading shortlisted candidates..." />
      ) : shortlistedQuery.isError ? (
        <ErrorState
          title="Could not load shortlisted candidates"
          message={getApiErrorMessage(shortlistedQuery.error)}
          onRetry={() => shortlistedQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No shortlisted candidates yet"
          description="Shortlist a candidate from the Candidates or Candidate Evaluation screen to automatically trigger contact extraction and unlock outreach workflows."
          action={
            <Link
              to="/candidates"
              className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              Browse Candidates
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {items.map((item) => {
              const active = selectedItem?.candidate_id === item.candidate_id;
              return (
                <button
                  key={item.shortlist_id}
                  type="button"
                  onClick={() => setSelectedCandidateId(item.candidate_id)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    active
                      ? "border-[#2563EB] bg-blue-50/40"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {item.candidate_name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {item.job_title || item.filename}
                      </p>
                    </div>
                    <StatusBadge
                      status={item.contact?.extraction_status ?? "pending"}
                    />
                  </div>

                  <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                    <p className="truncate">
                      Email: {item.contact?.email ?? "Unavailable"}
                    </p>
                    <p className="truncate">
                      Phone: {item.contact?.phone ?? "Unavailable"}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <StatusBadge status={item.communication_status} />
                    <StatusBadge status={item.interview_status} />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
            {selectedItem && (
              <ShortlistedDetailDrawer
                key={selectedItem.candidate_id}
                item={selectedItem}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
