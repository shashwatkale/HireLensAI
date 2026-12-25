import {
  CheckCircle2,
  MessageSquarePlus,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useState } from "react";

import type { HumanReviewDecisionPayload } from "../../types/api";
import ConfirmDialog from "../ui/ConfirmDialog";

interface ReviewPanelProps {
  threadId: string;
  workflowStatus: string;
  isSubmitting: boolean;
  isRecordingAudit: boolean;
  onDecision: (decision: HumanReviewDecisionPayload) => void;
  onRecordFeedback: (feedback: string) => void;
}

export default function ReviewPanel({
  workflowStatus,
  isSubmitting,
  isRecordingAudit,
  onDecision,
  onRecordFeedback,
}: ReviewPanelProps) {
  const [comments, setComments] = useState("");
  const [feedbackText, setFeedbackText] = useState("");
  const [pendingAction, setPendingAction] = useState<
    HumanReviewDecisionPayload["action"] | null
  >(null);

  const canDecide = workflowStatus === "awaiting_human_review";

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          HR Review &amp; Feedback
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Record criterion feedback in the audit log or submit a workflow
          decision. Human feedback never overwrites original AI assessments.
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="audit-feedback-textarea"
          className="block text-xs font-medium text-slate-700"
        >
          Audit Feedback Entry
        </label>
        <textarea
          id="audit-feedback-textarea"
          rows={3}
          value={feedbackText}
          onChange={(event) => setFeedbackText(event.target.value)}
          placeholder="Document evidence verification notes or corrections..."
          className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/15"
        />
        <button
          type="button"
          disabled={isRecordingAudit || !feedbackText.trim()}
          onClick={() => {
            onRecordFeedback(feedbackText.trim());
            setFeedbackText("");
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <MessageSquarePlus size={14} />
          {isRecordingAudit ? "Saving..." : "Save Audit Feedback"}
        </button>
      </div>

      {canDecide && (
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <label
            htmlFor="workflow-review-comments"
            className="block text-xs font-medium text-slate-700"
          >
            Workflow Review Decision Comments
          </label>
          <textarea
            id="workflow-review-comments"
            rows={2}
            value={comments}
            onChange={(event) => setComments(event.target.value)}
            placeholder="Summarize your HR review decision..."
            className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/15"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setPendingAction("approve_report")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 size={14} />
              Approve Report
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setPendingAction("request_more_evidence")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
            >
              <RefreshCw size={14} />
              Request More Evidence
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setPendingAction("reject_report")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-50"
            >
              <XCircle size={14} />
              Reject Report
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingAction !== null}
        title={
          pendingAction === "approve_report"
            ? "Approve Recruitment Report?"
            : pendingAction === "request_more_evidence"
              ? "Request Additional Evidence?"
              : "Reject This Report?"
        }
        description={
          pendingAction === "approve_report"
            ? "Finalizes the comparison report for this thread. No candidate is automatically hired or rejected."
            : pendingAction === "request_more_evidence"
              ? "Re-runs per-criterion evidence retrieval and evaluation (up to 1 refresh cycle)."
              : "Marks the report as rejected so it is not finalized. Applicants are never auto-rejected."
        }
        confirmLabel="Submit Decision"
        tone={pendingAction === "reject_report" ? "danger" : "primary"}
        isBusy={isSubmitting}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          if (!pendingAction) return;
          onDecision({
            action: pendingAction,
            comments: comments.trim(),
          });
          setPendingAction(null);
        }}
      />
    </div>
  );
}
