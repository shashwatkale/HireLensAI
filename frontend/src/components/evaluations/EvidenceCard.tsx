import { FileText } from "lucide-react";

import type { EvidenceCitation } from "../../types/api";

interface EvidenceCardProps {
  citation: EvidenceCitation;
}

export default function EvidenceCard({ citation }: EvidenceCardProps) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          <FileText size={13} className="text-[#2563EB]" />
          Section: {citation.section ?? "general"}
          {citation.page_number !== null && ` · Page ${citation.page_number}`}
        </span>
        <span className="font-mono text-[11px] text-slate-400">
          {citation.evidence_id}
        </span>
      </div>

      <blockquote className="mt-2 border-l-2 border-blue-400 pl-2.5 whitespace-pre-line text-slate-800">
        {citation.quote}
      </blockquote>
    </div>
  );
}
