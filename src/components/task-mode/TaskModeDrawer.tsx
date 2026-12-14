import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  HelpCircle,
  Paperclip,
  RotateCcw,
  Send,
  ShieldCheck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useTaskModeStore } from '../../store/useTaskModeStore';
import { getTaskBriefById } from '../../data/taskBankIndex';
import { loadVerifiedExp01InvoiceBytes } from '../../taskMode/scenarios/exp01Scenario';
import { formatExactFileSize } from '../../utils/documentBlobStore';
import { triggerBlobDownload } from '../../utils/reportExport';

export const TaskModeDrawer: React.FC = () => {
  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const activeAttemptId = useTaskModeStore((s) => s.activeAttemptId);
  const attempts = useTaskModeStore((s) => s.attempts);
  const drawerOpen = useTaskModeStore((s) => s.drawerOpen);
  const drawerTab = useTaskModeStore((s) => s.drawerTab);
  const setDrawerOpen = useTaskModeStore((s) => s.setDrawerOpen);
  const setDrawerTab = useTaskModeStore((s) => s.setDrawerTab);
  const revealHint = useTaskModeStore((s) => s.revealHint);
  const captureArtifactForActiveAttempt = useTaskModeStore(
    (s) => s.captureArtifactForActiveAttempt
  );
  const submitAttempt = useTaskModeStore((s) => s.submitAttempt);
  const startNewAttempt = useTaskModeStore((s) => s.startNewAttempt);

  const attempt =
    attempts.find((a) => a.id === activeAttemptId) ??
    attempts.find((a) => a.namespace === activeEnvironmentId);
  const brief = getTaskBriefById(attempt?.taskId);

  const [selectedArtifactIds, setSelectedArtifactIds] = useState<string[]>([]);
  const [replyText, setReplyText] = useState('');
  const [instructorReviewRequested, setInstructorReviewRequested] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sourceStatus, setSourceStatus] = useState<string | null>(null);
  const manualPdfInputRef = useRef<HTMLInputElement>(null);

  // Auto-select latest captured PDF when a new artifact is generated during the attempt
  const artifactCount = attempt?.generatedArtifacts.length ?? 0;
  useEffect(() => {
    if (!attempt || attempt.generatedArtifacts.length === 0) return;
    const latest = attempt.generatedArtifacts[attempt.generatedArtifacts.length - 1];
    setSelectedArtifactIds((prev) => (prev.includes(latest.id) ? prev : [...prev, latest.id]));
  }, [attempt?.id, artifactCount]);

  // Clean up object URL when drawer closes or unmounts
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!drawerOpen || !attempt || !brief) {
    return null;
  }

  const taskAttempts = attempts
    .filter((a) => a.taskId === attempt.taskId)
    .sort((a, b) => b.attemptNumber - a.attemptNumber);

  const latestSubmission =
    attempt.submissions.length > 0
      ? attempt.submissions[attempt.submissions.length - 1]
      : null;

  const handleDownloadSourceInvoice = async () => {
    setDrawerError(null);
    setSourceStatus(null);
    try {
      const { bytes, sha256 } = await loadVerifiedExp01InvoiceBytes();
      triggerBlobDownload(bytes, 'application/pdf', 'CC-318.pdf');
      setSourceStatus(
        `Verified original CC-318.pdf (SHA-256 ${sha256.slice(0, 12)}…) and downloaded.`
      );
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : 'Unable to load original CC-318.pdf.'
      );
    }
  };

  const handleTogglePreviewSourceInvoice = async () => {
    setDrawerError(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      return;
    }
    try {
      const { bytes, sha256 } = await loadVerifiedExp01InvoiceBytes();
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      ) as ArrayBuffer;
      const blob = new Blob([buffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setSourceStatus(
        `Previewing verified CC-318.pdf (${formatExactFileSize(bytes.byteLength)}, SHA-256 ${sha256.slice(0, 12)}…).`
      );
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : 'Unable to preview CC-318.pdf.'
      );
    }
  };

  const handleUploadDeliverablePdf = async (files: FileList | null) => {
    if (!files || files.length === 0 || uploadingPdf) return;
    setUploadingPdf(true);
    setDrawerError(null);
    try {
      for (const file of Array.from(files)) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (bytes.byteLength === 0) {
          throw new Error(`File "${file.name}" is empty (0 bytes).`);
        }
        const res = await captureArtifactForActiveAttempt({
          kind: 'uploaded-pdf',
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          bytes,
        });
        if (!res.ok) {
          throw new Error(res.error ?? `Failed to store "${file.name}".`);
        }
      }
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : 'Failed to upload deliverable PDF.');
    } finally {
      setUploadingPdf(false);
      if (manualPdfInputRef.current) {
        manualPdfInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setDrawerError(null);
    try {
      const res = await submitAttempt({
        attemptId: attempt.id,
        replyText,
        selectedArtifactIds,
        instructorReviewRequested,
      });
      if (!res.ok) {
        setDrawerError(res.error ?? 'Grading failed.');
      }
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : 'Submission grading failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    setDrawerError(null);
    try {
      const res = await startNewAttempt(attempt.taskId);
      if (!res.ok) {
        setDrawerError(res.error ?? 'Unable to start a clean retry.');
      } else {
        setSelectedArtifactIds([]);
        setReplyText('');
        setInstructorReviewRequested(false);
        setDrawerTab('brief');
      }
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={`Task Mode workspace for ${attempt.taskId}`}
      data-testid="task-mode.drawer"
      className="fixed top-0 right-0 bottom-0 z-[65] flex w-full max-w-[490px] flex-col border-l border-[#cfd7de] bg-white shadow-[-10px_0_30px_rgba(16,38,56,0.18)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#14364d] px-5 py-3.5 text-white">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-[#9cd4a7] uppercase">
            <span>{attempt.taskId}</span>
            <span>·</span>
            <span>Attempt #{attempt.attemptNumber}</span>
          </div>
          <h2 className="mt-0.5 text-[15px] font-semibold text-white">{brief.skillName}</h2>
        </div>
        <button
          type="button"
          aria-label="Close Task Mode drawer"
          data-testid="task-mode.drawer.close"
          onClick={() => setDrawerOpen(false)}
          className="rounded p-1.5 text-[#c7d7e3] hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#dce1e6] bg-[#f7f9fa] px-5">
        <button
          type="button"
          data-testid="task-mode.drawer.tab.brief"
          onClick={() => setDrawerTab('brief')}
          className={`border-b-2 px-3 py-2.5 text-[12.5px] font-semibold transition-colors ${
            drawerTab === 'brief'
              ? 'border-[#2974a6] text-[#14364d]'
              : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
          }`}
        >
          Client Brief &amp; Files
        </button>
        <button
          type="button"
          data-testid="task-mode.drawer.tab.submit"
          onClick={() => setDrawerTab('submit')}
          className={`border-b-2 px-3 py-2.5 text-[12.5px] font-semibold transition-colors ${
            drawerTab === 'submit'
              ? 'border-[#2974a6] text-[#14364d]'
              : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
          }`}
        >
          Submit &amp; Feedback
          {attempt.submissions.length > 0 && (
            <span className="ml-1.5 rounded-full bg-[#e4ecf2] px-1.5 py-0.5 text-[10.5px] text-[#295574]">
              {attempt.submissions.length}
            </span>
          )}
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 text-[13px] text-[#22292f]">
        {drawerError && (
          <div
            role="alert"
            data-testid="task-mode.drawer.error"
            className="mb-4 flex items-start gap-2 rounded-[4px] border border-[#e3a7a3] bg-[#fdeeed] px-3 py-2.5 text-[12.5px] text-[#a32c20]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{drawerError}</span>
          </div>
        )}

        {drawerTab === 'brief' ? (
          <div className="space-y-5">
            {/* Client Request Card */}
            <section className="rounded-[4px] border border-[#dce1e6] bg-[#f8fafc] p-4">
              <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <span>Message from Pam (Simulated)</span>
                <span>Due {brief.dueDate}</span>
              </div>
              <p
                data-testid="task-mode.drawer.client-request"
                className="mt-2 text-[13.5px] leading-relaxed font-medium text-[#14364d]"
              >
                &ldquo;{brief.request}&rdquo;
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11.5px] text-[#516676]">
                <span className="rounded-[3px] border border-[#d6e0e8] bg-white px-2 py-0.5">
                  Property context: {brief.propertyContext}
                </span>
                <span className="rounded-[3px] border border-[#d6e0e8] bg-white px-2 py-0.5">
                  Deliverable: {brief.deliverableLabel}
                </span>
              </div>
            </section>

            {/* Original Source Documents */}
            <section className="space-y-2.5">
              <h3 className="text-[11.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                Attached Source Documents
              </h3>
              {brief.sourceArtifacts.map((doc) => (
                <div
                  key={doc.id}
                  data-testid={`task-mode.source-doc.${doc.fileName}`}
                  className="rounded-[4px] border border-[#dce1e6] bg-white p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#22292f]">{doc.fileName}</div>
                        <div className="mt-0.5 text-[11.5px] text-[#5c6873]">
                          {formatExactFileSize(doc.sizeBytes)} · SHA-256:{' '}
                          <span className="font-mono">{doc.sha256.slice(0, 16)}</span>
                        </div>
                        <p className="mt-1 text-[12px] text-[#4a5560]">{doc.description}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid={`task-mode.source-doc.download.${doc.fileName}`}
                      onClick={() => void handleDownloadSourceInvoice()}
                      className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#2974a6] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#1f5e88]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download {doc.fileName}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`task-mode.source-doc.preview.${doc.fileName}`}
                      onClick={() => void handleTogglePreviewSourceInvoice()}
                      className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#cfd7de] bg-white px-3 py-1.5 text-[12px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#2974a6]" />
                      <span>{previewUrl ? 'Hide preview' : 'Inspect PDF'}</span>
                    </button>
                  </div>
                </div>
              ))}

              {sourceStatus && (
                <div
                  data-testid="task-mode.source-doc.status"
                  className="rounded-[3px] border border-[#c7dce9] bg-[#f2f8fc] px-3 py-2 text-[12px] text-[#1f5578]"
                >
                  {sourceStatus}
                </div>
              )}

              {previewUrl && (
                <div className="overflow-hidden rounded-[4px] border border-[#cfd7de] bg-[#f4f6f8]">
                  <iframe
                    title="CC-318.pdf preview"
                    src={previewUrl}
                    className="h-[340px] w-full bg-white"
                  />
                </div>
              )}
            </section>

            {/* Optional Progressive Hints */}
            <section className="space-y-2.5 border-t border-[#e5eaef] pt-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-[11.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  <HelpCircle className="h-3.5 w-3.5 text-[#8a5d10]" />
                  <span>Optional Hints</span>
                </h3>
                <span className="text-[11px] text-[#8a5d10]">
                  Revealing a hint marks this attempt as Assisted
                </span>
              </div>

              <div className="space-y-2">
                {brief.hints.map((hint, idx) => {
                  const isRevealed = attempt.revealedHintIds.includes(hint.id);
                  return (
                    <div
                      key={hint.id}
                      data-testid={`task-mode.hint.${hint.id}`}
                      className="rounded-[4px] border border-[#e5dfc9] bg-[#fdfbf4] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-[#5a4212]">
                          Hint {idx + 1}: {hint.title}
                        </span>
                        {!isRevealed && (
                          <button
                            type="button"
                            data-testid={`task-mode.hint.reveal.${hint.id}`}
                            onClick={() => revealHint(attempt.id, hint.id)}
                            className="rounded-[3px] border border-[#d4be80] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#6e4d0e] hover:bg-[#faf2dc]"
                          >
                            Reveal hint
                          </button>
                        )}
                      </div>
                      {isRevealed && (
                        <p
                          data-testid={`task-mode.hint.body.${hint.id}`}
                          className="mt-1.5 text-[12.5px] leading-relaxed text-[#3d4852]"
                        >
                          {hint.body}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Isolation metadata */}
            <section className="rounded-[4px] border border-[#e2e7ec] bg-[#fafbfc] px-3 py-2.5 text-[11.5px] text-[#5c6873]">
              <div className="flex items-center gap-1.5 font-medium text-[#354656]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#66b376]" />
                <span>Isolated Attempt Namespace</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#6d7a87]">
                {attempt.namespace} · v{attempt.scenarioVersion} · init{' '}
                {attempt.initialStateHash.slice(0, 12)}
              </div>
              <p className="mt-1">
                Your work here is stored separately from Live Mode, Practice Mode, and Portfolio
                2026. Reloading resumes this exact attempt.
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-5">
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {/* Report PDF Deliverable Evidence */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    Report PDF Deliverable Evidence
                  </label>
                  <div>
                    <button
                      type="button"
                      disabled={uploadingPdf}
                      data-testid="task-mode.submit.upload-pdf-btn"
                      onClick={() => manualPdfInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-[3px] border border-[#cfd7de] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#2974a6] hover:bg-[#f2f7fb]"
                    >
                      <Upload className="h-3 w-3" />
                      <span>{uploadingPdf ? 'Saving...' : 'Upload PDF'}</span>
                    </button>
                    <input
                      ref={manualPdfInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      data-testid="task-mode.submit.upload-pdf-input"
                      onChange={(e) => void handleUploadDeliverablePdf(e.target.files)}
                      className="sr-only"
                    />
                  </div>
                </div>

                {attempt.generatedArtifacts.length === 0 ? (
                  <div
                    data-testid="task-mode.submit.no-artifacts"
                    className="rounded-[4px] border border-dashed border-[#c7d2dc] bg-[#f8fafc] p-3 text-[12px] text-[#5c6873]"
                  >
                    No report PDF captured yet. Export a PDF from{' '}
                    <strong>Reports → Unpaid bills by property</strong> (it will be captured here
                    automatically), or upload a PDF manually.
                  </div>
                ) : (
                  <ul
                    data-testid="task-mode.submit.artifact-list"
                    className="space-y-1.5"
                  >
                    {attempt.generatedArtifacts.map((art) => {
                      const checked = selectedArtifactIds.includes(art.id);
                      return (
                        <li
                          key={art.id}
                          data-testid={`task-mode.submit.artifact.${art.id}`}
                          className={`rounded-[4px] border p-2.5 text-[12px] ${
                            checked
                              ? 'border-[#7ec28d] bg-[#f4fbf6]'
                              : 'border-[#dce1e6] bg-white'
                          }`}
                        >
                          <label className="flex cursor-pointer items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedArtifactIds((prev) =>
                                  prev.includes(art.id)
                                    ? prev.filter((id) => id !== art.id)
                                    : [...prev, art.id]
                                )
                              }
                              className="mt-0.5 h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 font-medium text-[#22292f]">
                                <Paperclip className="h-3.5 w-3.5 shrink-0 text-[#2974a6]" />
                                <span className="truncate">{art.fileName}</span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#5c6873]">
                                {art.reportName ? `${art.reportName} · ` : ''}
                                {formatExactFileSize(art.sizeBytes)} · SHA-256{' '}
                                <span className="font-mono">{art.sha256.slice(0, 12)}</span>
                              </div>
                              {art.reportFilters && art.reportFilters.length > 0 && (
                                <div className="mt-0.5 text-[11px] text-[#46535f]">
                                  {art.reportFilters
                                    .map((f) => `${f.label}: ${f.value}`)
                                    .join(' | ')}
                                </div>
                              )}
                            </div>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Simulated Reply to Pam */}
              <section className="space-y-1.5">
                <label
                  htmlFor="task-mode-reply-input"
                  className="block text-[11.5px] font-semibold tracking-wider text-[#5c6873] uppercase"
                >
                  Simulated Reply to Pam
                </label>
                <textarea
                  id="task-mode-reply-input"
                  data-testid="task-mode.submit.reply-input"
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Summarize what you recorded and which report PDF is attached (stored locally only — no email is sent)..."
                  className="w-full rounded-[4px] border border-[#cfd7de] bg-white px-3 py-2 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
                <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[#4a5560]">
                  <input
                    type="checkbox"
                    data-testid="task-mode.submit.instructor-review"
                    checked={instructorReviewRequested}
                    onChange={(e) => setInstructorReviewRequested(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[#cfd6dd] accent-[#2974a6]"
                  />
                  <span>Flag for optional instructor review</span>
                </label>
              </section>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="task-mode.submit.action.grade"
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[4px] bg-[#66b376] px-4 text-[13px] font-semibold text-white hover:bg-[#55a265] disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{submitting ? 'Grading...' : 'Submit for Grading'}</span>
                </button>

                <button
                  type="button"
                  disabled={retrying}
                  data-testid="task-mode.submit.action.clean-retry"
                  onClick={() => void handleStartRetry()}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[4px] border border-[#cfd7de] bg-white px-3.5 text-[12.5px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#2974a6]" />
                  <span>{retrying ? 'Starting...' : 'Start Clean Retry'}</span>
                </button>
              </div>
            </form>

            {/* Latest Grading Feedback */}
            {latestSubmission && (
              <section
                data-testid="task-mode.grading-results"
                data-outcome={latestSubmission.outcome}
                className="space-y-3 border-t border-[#e5eaef] pt-4"
              >
                <div
                  className={`rounded-[4px] border p-3.5 ${
                    latestSubmission.outcome === 'passed_independently'
                      ? 'border-[#a9dbb6] bg-[#eef9f0] text-[#1f6b35]'
                      : latestSubmission.outcome === 'completed_with_help'
                        ? 'border-[#b5d4ea] bg-[#edf5fc] text-[#1b5784]'
                        : 'border-[#e8b4af] bg-[#fdeeed] text-[#9b2c20]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      data-testid="task-mode.grading-results.outcome"
                      className="text-[13px] font-bold"
                    >
                      {latestSubmission.outcome === 'passed_independently'
                        ? 'Passed Independently'
                        : latestSubmission.outcome === 'completed_with_help'
                          ? 'Completed with Help'
                          : 'Retry Needed'}
                    </span>
                    <span className="text-[11px] font-medium">
                      {latestSubmission.checks.filter((c) => c.passed).length}/
                      {latestSubmission.checks.length} checks passed
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed">
                    {latestSubmission.summaryFeedback}
                  </p>
                </div>

                <ul
                  data-testid="task-mode.grading-results.checks"
                  className="space-y-1.5"
                >
                  {latestSubmission.checks.map((chk) => (
                    <li
                      key={chk.id}
                      data-testid={`task-mode.grading-check.${chk.id}`}
                      data-passed={String(chk.passed)}
                      className={`flex items-start gap-2 rounded-[4px] border px-3 py-2 text-[12px] ${
                        chk.passed
                          ? 'border-[#d6e9da] bg-[#fafdfb]'
                          : 'border-[#f0c7c3] bg-[#fff8f8]'
                      }`}
                    >
                      {chk.passed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4aa35f]" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#c93b2b]" />
                      )}
                      <div>
                        <div className="font-semibold text-[#22292f]">{chk.label}</div>
                        <div className="mt-0.5 text-[11.5px] text-[#4a5560]">{chk.detail}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Previous Attempts History */}
            {taskAttempts.length > 1 && (
              <section className="space-y-2 border-t border-[#e5eaef] pt-4">
                <h3 className="text-[11.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  Attempt History ({taskAttempts.length})
                </h3>
                <ul className="space-y-1.5 text-[12px]">
                  {taskAttempts.map((hist) => (
                    <li
                      key={hist.id}
                      className="flex items-center justify-between rounded-[3px] border border-[#e2e7ec] bg-[#fafbfc] px-3 py-2"
                    >
                      <div>
                        <span className="font-semibold text-[#22292f]">
                          Attempt #{hist.attemptNumber}
                        </span>{' '}
                        <span className="text-[#5c6873]">
                          · {hist.submissions.length} submission
                          {hist.submissions.length === 1 ? '' : 's'} · {hist.hintsUsed} hints
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-[#295574]">
                        {hist.status.replace(/_/g, ' ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
