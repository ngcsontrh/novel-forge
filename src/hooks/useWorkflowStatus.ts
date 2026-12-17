import { useRef, useState } from "react";
import type { ExportFormat } from "~/services/bookExporter";
import { PendingVerificationError } from "~/services/resourceLoader";

export type ResumeAction =
  { type: "inspect" } | { type: "download"; format: ExportFormat };

export function getErrorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}

export function useWorkflowStatus() {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [canResume, setCanResume] = useState(false);
  const resumeAction = useRef<ResumeAction>({ type: "inspect" });

  function beginTask(initialProgress: string) {
    setLoading(true);
    setError("");
    setProgress(initialProgress);
  }

  function finishTask() {
    setLoading(false);
  }

  function clearResume() {
    setCanResume(false);
  }

  function failTask(
    reason: unknown,
    fallbackMessage: string,
    onPendingVerification?: ResumeAction,
  ) {
    setError(getErrorMessage(reason, fallbackMessage));
    if (onPendingVerification && reason instanceof PendingVerificationError) {
      resumeAction.current = onPendingVerification;
      setCanResume(true);
    } else if (onPendingVerification) {
      setCanResume(false);
    }
  }

  function getResumeAction(): ResumeAction {
    return resumeAction.current;
  }

  return {
    loading,
    progress,
    error,
    canResume,
    setProgress,
    setError,
    beginTask,
    finishTask,
    clearResume,
    failTask,
    getResumeAction,
  };
}
