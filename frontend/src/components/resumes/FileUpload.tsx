import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  LoaderCircle,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState } from "react";

import { getApiErrorMessage } from "../../api/client";
import { uploadResumes } from "../../api/resumes";
import { formatBytes } from "../../lib/formatters";
import type { ResumeUploadResponse } from "../../types/api";
import StatusBadge from "../ui/StatusBadge";

const ALLOWED_EXTENSIONS = [".pdf", ".docx"];
const MAX_FILES = 15;
const MAX_BYTES = 10 * 1024 * 1024;

interface FileUploadProps {
  onSuccess?: (result: ResumeUploadResponse) => void;
}

export default function FileUpload({ onSuccess }: FileUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [lastAttemptedFiles, setLastAttemptedFiles] = useState<File[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const mutation = useMutation({
    mutationFn: uploadResumes,
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      const failedNames = new Set(
        data.results
          .filter(
            (item) => item.status !== "completed" && item.status !== "duplicate",
          )
          .map((item) => item.filename),
      );
      const retryQueue = variables.filter((file) => failedNames.has(file.name));
      setLastAttemptedFiles(retryQueue);
      setSelectedFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      onSuccess?.(data);
    },
  });

  function addFiles(incoming: FileList | null) {
    if (!incoming) return;
    setValidationError(null);

    const valid: File[] = [];
    const rejected: string[] = [];

    for (const file of Array.from(incoming)) {
      const lower = file.name.toLowerCase();
      const hasValidExt = ALLOWED_EXTENSIONS.some((ext) =>
        lower.endsWith(ext),
      );
      if (!hasValidExt) {
        rejected.push(`${file.name} (PDF/DOCX only)`);
        continue;
      }
      if (file.size === 0) {
        rejected.push(`${file.name} (empty file)`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        rejected.push(`${file.name} (exceeds 10 MB)`);
        continue;
      }
      valid.push(file);
    }

    setSelectedFiles((prev) => {
      const existingKeys = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const deduped = valid.filter(
        (f) => !existingKeys.has(`${f.name}-${f.size}`),
      );
      const combined = [...prev, ...deduped];
      if (combined.length > MAX_FILES) {
        setValidationError(`Maximum ${MAX_FILES} resumes allowed per batch.`);
        return combined.slice(0, MAX_FILES);
      }
      return combined;
    });

    if (rejected.length > 0) {
      setValidationError(`Skipped: ${rejected.join(", ")}`);
    }
  }

  function removeFile(index: number) {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleUpload(filesToSend: File[]) {
    if (filesToSend.length === 0) {
      setValidationError("Select at least one PDF or DOCX resume to upload.");
      return;
    }
    setValidationError(null);
    mutation.mutate(filesToSend);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Batch Resume Upload
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            PDF or DOCX · up to 15 files per batch · max 10 MB each
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx"
            className="hidden"
            onChange={(event) => addFiles(event.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={mutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <FileText size={14} />
            Select Files
          </button>

          <button
            type="button"
            onClick={() => handleUpload(selectedFiles)}
            disabled={mutation.isPending || selectedFiles.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {mutation.isPending ? (
              <>
                <LoaderCircle size={14} className="animate-spin" />
                Extracting &amp; Indexing...
              </>
            ) : (
              <>
                <Upload size={14} />
                Upload{" "}
                {selectedFiles.length > 0 ? `(${selectedFiles.length})` : ""}
              </>
            )}
          </button>
        </div>
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          addFiles(event.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center transition ${
          isDragging
            ? "border-[#2563EB] bg-blue-50"
            : "border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50"
        }`}
      >
        <Upload size={18} className="text-slate-400" />
        <p className="mt-1.5 text-sm font-medium text-slate-700">
          Drop PDF or DOCX resumes here, or click to browse
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          Resumes are parsed, structured with Qwen3, and indexed into Qdrant
        </p>
      </div>

      {mutation.isPending && (
        <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <div className="flex items-center justify-between text-xs font-medium text-blue-800">
            <span>Processing {selectedFiles.length} resume(s)...</span>
            <span>LLM extraction + embeddings</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-[#2563EB]" />
          </div>
        </div>
      )}

      {selectedFiles.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {selectedFiles.map((file, index) => (
            <li
              key={`${file.name}-${file.size}`}
              className="flex items-center justify-between px-3 py-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileText size={14} className="shrink-0 text-[#2563EB]" />
                <span className="truncate font-medium text-slate-800">
                  {file.name}
                </span>
                <span className="shrink-0 text-slate-400">
                  {formatBytes(file.size)}
                </span>
              </div>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                disabled={mutation.isPending}
                onClick={() => removeFile(index)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {validationError && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {mutation.isError && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <div className="flex items-start gap-2">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{getApiErrorMessage(mutation.error)}</span>
          </div>
          {selectedFiles.length > 0 && (
            <button
              type="button"
              onClick={() => handleUpload(selectedFiles)}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-red-300 bg-white px-2.5 py-1 font-medium text-red-700 hover:bg-red-100"
            >
              <RotateCcw size={12} />
              Retry
            </button>
          )}
        </div>
      )}

      {mutation.isSuccess && mutation.data && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <CheckCircle2 size={15} className="text-emerald-600" />
              <span>
                Processed {mutation.data.total_uploaded} file(s):{" "}
                {mutation.data.successful} succeeded, {mutation.data.failed}{" "}
                failed
              </span>
            </div>

            {lastAttemptedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => handleUpload(lastAttemptedFiles)}
                disabled={mutation.isPending}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw size={12} />
                Retry Failed ({lastAttemptedFiles.length})
              </button>
            )}
          </div>

          <ul className="mt-2.5 space-y-1.5 text-xs">
            {mutation.data.results.map((item) => (
              <li
                key={item.candidate_id ?? item.filename}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <StatusBadge status={item.status} />
                  <span className="truncate font-medium text-slate-800">
                    {item.filename}
                  </span>
                </div>
                {item.status === "completed" ? (
                  <span className="text-slate-600">
                    {item.chunks_indexed ?? 0} chunks ·{" "}
                    {(item.skills ?? []).length} skills
                  </span>
                ) : item.status === "duplicate" ? (
                  <span className="text-amber-700">
                    Already ingested (ID:{" "}
                    {item.candidate_id?.slice(0, 8) ?? "existing"})
                  </span>
                ) : (
                  <span className="text-red-600">
                    {item.error ?? "Upload failed"}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
