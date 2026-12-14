import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Check,
  FileText,
  FolderOpen,
  GripVertical,
  Info,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import type {
  BatchedPerReportFilter,
  BatchedReportAttachment,
  BatchedReportItem,
} from '../../../types/domain';
import {
  buildBatchedReportPages,
  generateAndPersistImmutableBatch,
  validatePdfAttachmentBytes,
} from '../../../utils/pdfZipGenerator';
import { saveArtifactBytes } from '../../../utils/documentBlobStore';
import { getMc101InvoiceBytes, MC101_INVOICE_FILENAME } from '../../../data/mc101InvoiceBytes';
import { formatSandboxToday } from '../../../utils/accounting';

interface BatchedReportWizardProps {
  onClose: () => void;
  onGenerated: (item: BatchedReportItem) => void;
}

const AVAILABLE_BATCH_REPORTS = [
  {
    slug: 'rental-owner-statement',
    title: 'Rental owner statement',
    description: 'Beginning cash, additions, subtractions, adjustments, and available funds.',
  },
  {
    slug: 'income-statement-detailed',
    title: 'Income statement detailed',
    description: 'Detailed income and expense transactions by account.',
  },
];

const DEFAULT_REPORT_CONFIGS: Record<string, BatchedPerReportFilter> = {
  'rental-owner-statement': {
    dateRange: 'Last Month',
    fromDate: '11/1/2026',
    toDate: '11/30/2026',
    basis: 'Cash',
    includeTransactionDetails: true,
    displayBy: 'Date',
    reportMessage: '',
  },
  'income-statement-detailed': {
    dateRange: 'Last Month',
    fromDate: '11/1/2026',
    toDate: '11/30/2026',
    basis: 'Cash',
    includeTransactionDetails: true,
    displayBy: 'Date',
    reportMessage: '',
  },
};

export const BatchedReportWizard: React.FC<BatchedReportWizardProps> = ({
  onClose,
  onGenerated,
}) => {
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const reportSettings = useAppStore((s) => s.reportSettings);
  const createBatchedReport = useAppStore((s) => s.createBatchedReport);

  const [step, setStep] = useState<number>(1);
  const [entityType, setEntityType] = useState<'Rental properties' | 'Rental owners'>(
    'Rental properties'
  );
  const [entitySearch, setEntitySearch] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>(['prop-sample']);
  const [selectedReportSlugs, setSelectedReportSlugs] = useState<string[]>([
    'rental-owner-statement',
    'income-statement-detailed',
  ]);
  const [reportConfigs, setReportConfigs] =
    useState<Record<string, BatchedPerReportFilter>>(DEFAULT_REPORT_CONFIGS);
  const [attachmentTab, setAttachmentTab] = useState<'upload' | 'buildium'>('upload');
  const [defaultPlacement, setDefaultPlacement] = useState<'end' | 'beginning'>('end');
  const [attachments, setAttachments] = useState<BatchedReportAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [activeReviewPropertyId, setActiveReviewPropertyId] = useState<string>('prop-sample');
  const [exportMode, setExportMode] = useState<'consolidated' | 'separate'>('consolidated');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragReportIndex, setDragReportIndex] = useState<number | null>(null);

  const filteredProperties = useMemo(() => {
    const q = entitySearch.trim().toLowerCase();
    if (!q) return properties;
    return properties.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q) ||
        (p.address ?? '').toLowerCase().includes(q)
    );
  }, [properties, entitySearch]);

  const filteredAvailableReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    if (!q) return AVAILABLE_BATCH_REPORTS;
    return AVAILABLE_BATCH_REPORTS.filter(
      (r) => r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)
    );
  }, [reportSearch]);

  const toggleProperty = (propId: string) => {
    setSelectedPropertyIds((prev) =>
      prev.includes(propId) ? prev.filter((id) => id !== propId) : [...prev, propId]
    );
    setError(null);
  };

  const toggleReportSlug = (slug: string) => {
    setSelectedReportSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
    setError(null);
  };

  const moveReport = (index: number, delta: -1 | 1) => {
    setSelectedReportSlugs((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const reorderReportTo = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setSelectedReportSlugs((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  };

  const updateReportConfig = (slug: string, patch: Partial<BatchedPerReportFilter>) => {
    setReportConfigs((prev) => ({
      ...prev,
      [slug]: {
        ...(prev[slug] ?? DEFAULT_REPORT_CONFIGS['rental-owner-statement']),
        ...patch,
      },
    }));
  };

  const updateGlobalPlacement = (placement: 'end' | 'beginning') => {
    setDefaultPlacement(placement);
    setAttachments((prev) => prev.map((a) => ({ ...a, placement })));
  };

  const handleAddSampleMc101Invoice = async () => {
    setAttachmentError(null);
    const capturedEnvId = useAppStore.getState().activeEnvironmentId;
    const targetProp = selectedPropertyIds[0] ?? 'prop-sample';
    if (attachments.some((a) => a.kind === 'mc101-invoice' && a.propertyId === targetProp)) {
      return;
    }
    const bytes = getMc101InvoiceBytes();
    const validation = await validatePdfAttachmentBytes(MC101_INVOICE_FILENAME, bytes);
    if (!validation.valid) {
      setAttachmentError(validation.error);
      return;
    }
    const attId = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const artifactId = `artifact-upload-${attId}`;
    await saveArtifactBytes(artifactId, bytes, capturedEnvId);
    setAttachments((prev) => [
      ...prev,
      {
        id: attId,
        name: MC101_INVOICE_FILENAME,
        placement: defaultPlacement,
        propertyId: targetProp,
        kind: 'mc101-invoice',
        artifactId,
        mimeType: 'application/pdf',
        sizeBytes: validation.sizeBytes,
        pageCount: validation.pageCount,
        summary: 'TRAINING SAMPLE / NOT PAYABLE — $150.00 Repairs invoice MC-101',
      },
    ]);
  };

  const handleUploadCustomFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachmentError(null);
    const capturedEnvId = useAppStore.getState().activeEnvironmentId;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const validation = await validatePdfAttachmentBytes(file.name, bytes);
    if (!validation.valid) {
      setAttachmentError(validation.error);
      return;
    }

    const targetProp = selectedPropertyIds[0] ?? 'prop-sample';
    const attId = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const artifactId = `artifact-upload-${attId}`;
    await saveArtifactBytes(artifactId, bytes, capturedEnvId);

    setAttachments((prev) => [
      ...prev,
      {
        id: attId,
        name: file.name,
        placement: defaultPlacement,
        propertyId: targetProp,
        kind: 'custom',
        artifactId,
        mimeType: 'application/pdf',
        sizeBytes: validation.sizeBytes,
        pageCount: validation.pageCount,
        summary: `Uploaded PDF (${validation.pageCount} ${validation.pageCount === 1 ? 'page' : 'pages'}, ${(validation.sizeBytes / 1024).toFixed(1)} KB)`,
      },
    ]);
  };

  const primaryCfg =
    reportConfigs[selectedReportSlugs[0] ?? 'rental-owner-statement'] ??
    DEFAULT_REPORT_CONFIGS['rental-owner-statement'];

  const previewDraftBatch: BatchedReportItem = useMemo(() => {
    const firstProp = properties.find((p) => p.id === selectedPropertyIds[0]);
    const baseName =
      selectedPropertyIds.length === 1 && firstProp
        ? `${firstProp.name.replace(/[^a-zA-Z0-9]+/g, '-')}-Owner-Packet-Nov-2026.pdf`
        : 'Owner-Packet-Batch-Nov-2026.pdf';

    return {
      id: 'draft',
      createdAt: `${formatSandboxToday()} 9:00 AM`,
      sharedAt: null,
      sharedOwnerIds: [],
      entityType,
      propertyIds: selectedPropertyIds,
      reportSlugs: selectedReportSlugs,
      fromDate: primaryCfg.fromDate,
      toDate: primaryCfg.toDate,
      basis: primaryCfg.basis,
      includeTransactionDetails: primaryCfg.includeTransactionDetails,
      reportConfigs,
      attachments,
      exportMode,
      status: 'Ready',
      expiresLabel: 'Expires in 7 days',
      fileName: baseName,
      pageCount: 1,
    };
  }, [
    properties,
    entityType,
    selectedPropertyIds,
    selectedReportSlugs,
    primaryCfg,
    reportConfigs,
    attachments,
    exportMode,
  ]);

  const computedPageCount = useMemo(() => {
    if (selectedPropertyIds.length === 0 || selectedReportSlugs.length === 0) return 0;
    const reportOnlyPages = buildBatchedReportPages(
      { ...previewDraftBatch, attachments: [] },
      {
        properties,
        units,
        leases,
        vendorBills,
        vendors,
        bankTransactions,
        reportSettings,
      }
    ).length;
    const attachmentPages = attachments
      .filter((a) => selectedPropertyIds.includes(a.propertyId))
      .reduce((sum, a) => sum + (a.pageCount ?? 1), 0);
    return reportOnlyPages + attachmentPages;
  }, [
    previewDraftBatch,
    selectedPropertyIds,
    selectedReportSlugs.length,
    attachments,
    properties,
    units,
    leases,
    vendorBills,
    vendors,
    bankTransactions,
    reportSettings,
  ]);

  const handleNext = () => {
    if (step === 1 && selectedPropertyIds.length === 0) {
      setError('Select at least one property.');
      return;
    }
    if (step === 2 && selectedReportSlugs.length === 0) {
      setError('Select at least one report to include in the batch.');
      return;
    }
    if (step === 4 && !selectedPropertyIds.includes(activeReviewPropertyId)) {
      setActiveReviewPropertyId(selectedPropertyIds[0] ?? 'prop-sample');
    }
    setError(null);
    setStep((s) => Math.min(6, s + 1));
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    const { activeEnvironmentId: capturedEnvId, environmentSwitchToken: capturedToken } =
      useAppStore.getState();
    try {
      const batchId = `batch-${Date.now()}`;
      const draft: BatchedReportItem = {
        ...previewDraftBatch,
        id: batchId,
        pageCount: Math.max(1, computedPageCount),
      };
      const immutableBatch = await generateAndPersistImmutableBatch(
        draft,
        {
          properties,
          units,
          leases,
          vendorBills,
          vendors,
          bankTransactions,
          reportSettings,
        },
        capturedEnvId
      );
      const latest = useAppStore.getState();
      if (
        latest.activeEnvironmentId !== capturedEnvId ||
        latest.environmentSwitchToken !== capturedToken
      ) {
        setError('Batch generation was cancelled because the active sandbox environment changed.');
        setIsGenerating(false);
        return;
      }
      createBatchedReport(immutableBatch);
      onGenerated(immutableBatch);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to generate immutable PDF/ZIP batched report.'
      );
      setIsGenerating(false);
    }
  };

  const effectiveReviewPropertyId = selectedPropertyIds.includes(activeReviewPropertyId)
    ? activeReviewPropertyId
    : selectedPropertyIds[0] ?? 'prop-sample';

  const effectiveReviewProperty = properties.find((p) => p.id === effectiveReviewPropertyId);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Batched reports"
      data-testid="reports.batched.wizard"
      className="fixed inset-0 z-[75] flex flex-col bg-white"
    >
      {/* Top Bar with centered compact 1-6 circle stepper matching screenshots/owner-packet/05..10 */}
      <div className="relative flex h-[60px] shrink-0 items-center justify-between border-b border-[#e2e7ec] bg-white px-7">
        <h2 className="text-[18px] font-normal text-[#22292f]">Batched reports</h2>

        <div
          aria-label="Wizard steps"
          className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center"
        >
          {[1, 2, 3, 4, 5, 6].map((num, idx) => {
            const done = num < step;
            const active = num === step;
            return (
              <React.Fragment key={num}>
                {idx > 0 && (
                  <span
                    className={`h-[1.5px] w-7 sm:w-10 ${
                      num <= step ? 'bg-[#66b376]' : 'bg-[#d4dbe1]'
                    }`}
                  />
                )}
                <button
                  type="button"
                  aria-label={`Step ${num}`}
                  onClick={() => {
                    if (num <= step) setStep(num);
                  }}
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#66b376] text-white'
                      : done
                        ? 'bg-[#66b376] text-white'
                        : 'border border-[#cfd6dd] bg-white text-[#7a8793]'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : num}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Close batched report wizard"
          onClick={onClose}
          className="rounded p-1.5 text-[#7a8793] hover:bg-[#edf1f4] hover:text-[#22292f]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main White Workspace Body */}
      <div className="flex-1 overflow-y-auto px-8 py-8">
        <div className="mx-auto max-w-[960px]">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-[4px] border border-[#e3a7a3] bg-[#fdeeed] px-4 py-2.5 text-[13px] text-[#a32c20]"
            >
              {error}
            </div>
          )}

          {/* STEP 1: Select report entities (matching 05-wizard-step1-entities.jpg) */}
          {step === 1 && (
            <div data-testid="reports.batched.wizard.step-1" className="space-y-5">
              <div className="text-center">
                <h3 className="text-[24px] font-normal text-[#22292f]">Select report entities</h3>
                <p className="mt-1 text-[13px] text-[#5c6873]">
                  Choose the properties or rental owners to include in this batched report.
                </p>
              </div>

              <div className="mx-auto max-w-[900px] space-y-4">
                <div className="w-[260px]">
                  <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    PROPERTIES OR COMPANY
                  </label>
                  <select
                    aria-label="Properties or company"
                    value={entityType}
                    onChange={(e) =>
                      setEntityType(e.target.value as 'Rental properties' | 'Rental owners')
                    }
                    className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-3 text-[13px] text-[#22292f]"
                  >
                    <option value="Rental properties">Rental properties</option>
                    <option value="Rental owners">Rental owners</option>
                  </select>
                </div>

                <div className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white">
                  {/* Search input row */}
                  <div className="border-b border-[#e5eaef] px-4 py-3">
                    <div className="relative max-w-[340px]">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8793]" />
                      <input
                        type="text"
                        placeholder="Search properties..."
                        value={entitySearch}
                        onChange={(e) => setEntitySearch(e.target.value)}
                        className="h-[34px] w-full rounded-[3px] border border-[#cfd6dd] pr-8 pl-8 text-[13px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                      />
                      {entitySearch && (
                        <button
                          type="button"
                          aria-label="Clear search"
                          onClick={() => setEntitySearch('')}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#7a8793] hover:text-[#22292f]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Blue selection bar matching 05-wizard-step1-entities.jpg */}
                  {selectedPropertyIds.length > 0 && (
                    <div className="flex items-center gap-4 bg-[#2c7fb8] px-4 py-2 text-[13px] font-medium text-white">
                      <span>{selectedPropertyIds.length} selected</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPropertyIds([])}
                        className="underline hover:text-[#d9ecf8]"
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#e2e7ec] bg-[#f8fafb] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                        <th className="w-[46px] px-4 py-2.5" />
                        <th className="px-3 py-2.5">PROPERTY</th>
                        <th className="px-4 py-2.5">RENTAL OWNER</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProperties.map((prop) => {
                        const checked = selectedPropertyIds.includes(prop.id);
                        return (
                          <tr
                            key={prop.id}
                            className={`border-b border-[#ebeff2] last:border-b-0 ${
                              checked ? 'bg-[#f4f9fd]' : 'hover:bg-[#fafbfc]'
                            }`}
                          >
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                aria-label={`Select ${prop.name}`}
                                data-testid={`reports.batched.wizard.property.${prop.id}`}
                                checked={checked}
                                onChange={() => toggleProperty(prop.id)}
                                className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                              />
                            </td>
                            <td className="px-3 py-3 font-medium text-[#22292f]">{prop.name}</td>
                            <td className="px-4 py-3 text-[#5c6873]">{prop.ownerName}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Select reports (matching 06-wizard-step2-reports.jpg) */}
          {step === 2 && (
            <div data-testid="reports.batched.wizard.step-2" className="space-y-6">
              <div className="text-center">
                <h3 className="text-[24px] font-normal text-[#22292f]">Select reports</h3>
                <p className="mt-1 text-[13px] text-[#5c6873]">
                  Select and order the reports to include in each property packet.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {/* Left: Available reports */}
                <div className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white">
                  <div className="flex items-center gap-1.5 border-b border-[#e5eaef] bg-[#f8fafb] px-4 py-3 text-[13.5px] font-semibold text-[#22292f]">
                    <span>Available reports</span>
                    <Info className="h-3.5 w-3.5 text-[#7a8793]" />
                  </div>
                  <div className="border-b border-[#e5eaef] px-4 py-2.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8793]" />
                      <input
                        type="text"
                        placeholder="Search reports"
                        value={reportSearch}
                        onChange={(e) => setReportSearch(e.target.value)}
                        className="h-[32px] w-full rounded-[3px] border border-[#cfd6dd] pr-3 pl-8 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="divide-y divide-[#ebeff2]">
                    {filteredAvailableReports.map((rep) => {
                      const selected = selectedReportSlugs.includes(rep.slug);
                      return (
                        <label
                          key={rep.slug}
                          className="flex cursor-pointer items-start gap-3 px-4 py-3.5 hover:bg-[#f8fafc]"
                        >
                          <input
                            type="checkbox"
                            data-testid={`reports.batched.wizard.report.${rep.slug}`}
                            checked={selected}
                            onChange={() => toggleReportSlug(rep.slug)}
                            className="mt-0.5 h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                          />
                          <div>
                            <div className="text-[13px] font-medium text-[#22292f]">
                              {rep.title}
                            </div>
                            <div className="mt-0.5 text-[12px] text-[#5c6873]">
                              {rep.description}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Right: Selected reports with drag-and-drop & keyboard reorder */}
                <div className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white">
                  <div className="border-b border-[#e5eaef] bg-[#f8fafb] px-4 py-3">
                    <div className="text-[13.5px] font-semibold text-[#22292f]">
                      Selected reports ({selectedReportSlugs.length})
                    </div>
                    <div className="text-[12px] text-[#5c6873]">Click and drag to reorder.</div>
                  </div>
                  <div className="space-y-2 p-4">
                    {selectedReportSlugs.length === 0 ? (
                      <div className="py-8 text-center text-[12.5px] text-[#7a8793]">
                        No reports selected.
                      </div>
                    ) : (
                      selectedReportSlugs.map((slug, idx) => {
                        const meta = AVAILABLE_BATCH_REPORTS.find((r) => r.slug === slug);
                        return (
                          <div
                            key={slug}
                            draggable
                            onDragStart={() => setDragReportIndex(idx)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                              if (dragReportIndex !== null) {
                                reorderReportTo(dragReportIndex, idx);
                                setDragReportIndex(null);
                              }
                            }}
                            className="flex items-center justify-between rounded-[4px] border border-[#dce1e6] bg-white px-3.5 py-2.5 text-[13px] shadow-[0_1px_2px_rgba(16,38,56,0.03)]"
                          >
                            <span className="flex items-center gap-2 font-medium text-[#22292f]">
                              <GripVertical className="h-4 w-4 cursor-grab text-[#8a96a3]" />
                              <span>{meta?.title ?? slug}</span>
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-label="Move up"
                                disabled={idx === 0}
                                onClick={() => moveReport(idx, -1)}
                                className="rounded p-1 text-[#5c6873] hover:bg-[#eef2f5] disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Move down"
                                disabled={idx === selectedReportSlugs.length - 1}
                                onClick={() => moveReport(idx, 1)}
                                className="rounded p-1 text-[#5c6873] hover:bg-[#eef2f5] disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${meta?.title ?? slug}`}
                                onClick={() => toggleReportSlug(slug)}
                                className="rounded p-1 text-[#7a8793] hover:bg-[#fdeeed] hover:text-[#c93b2b]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Adjust filters — independent card per selected report (matching 07-wizard-step3-filters.jpg) */}
          {step === 3 && (
            <div data-testid="reports.batched.wizard.step-3" className="space-y-6">
              <div className="text-center">
                <h3 className="text-[24px] font-normal text-[#22292f]">Adjust filters</h3>
                <p className="mt-1 text-[13px] text-[#5c6873]">
                  Customize date range, accounting basis, and options independently for each
                  selected report.
                </p>
              </div>

              <div className="mx-auto max-w-[900px] space-y-5">
                {selectedReportSlugs.map((slug, idx) => {
                  const meta = AVAILABLE_BATCH_REPORTS.find((r) => r.slug === slug);
                  const cfg =
                    reportConfigs[slug] ?? DEFAULT_REPORT_CONFIGS['rental-owner-statement'];
                  const isOwnerStmt = slug === 'rental-owner-statement';

                  return (
                    <section
                      key={slug}
                      data-testid={`reports.batched.wizard.filter-card.${slug}`}
                      className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
                    >
                      <h4 className="mb-4 border-b border-[#ebeff2] pb-2.5 text-[16px] font-medium text-[#22292f]">
                        {meta?.title ?? slug}
                      </h4>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div>
                          <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                            DATE RANGE
                          </label>
                          <select
                            value={cfg.dateRange}
                            onChange={(e) => {
                              const dr = e.target.value as BatchedPerReportFilter['dateRange'];
                              const dates =
                                dr === 'Last Month'
                                  ? { fromDate: '11/1/2026', toDate: '11/30/2026' }
                                  : dr === 'This Month'
                                    ? { fromDate: '12/1/2026', toDate: '12/31/2026' }
                                    : {};
                              updateReportConfig(slug, { dateRange: dr, ...dates });
                            }}
                            className="h-[34px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-3 text-[13px]"
                          >
                            <option value="Last Month">Last Month</option>
                            <option value="This Month">This Month</option>
                            <option value="Custom">Custom</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                            FROM
                          </label>
                          <input
                            type="text"
                            data-testid={
                              idx === 0
                                ? 'reports.batched.wizard.input.from'
                                : `reports.batched.wizard.input.from.${slug}`
                            }
                            value={cfg.fromDate}
                            onChange={(e) =>
                              updateReportConfig(slug, { fromDate: e.target.value })
                            }
                            className="h-[34px] w-full rounded-[3px] border border-[#cfd6dd] px-3 text-[13px]"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                            TO
                          </label>
                          <input
                            type="text"
                            data-testid={
                              idx === 0
                                ? 'reports.batched.wizard.input.to'
                                : `reports.batched.wizard.input.to.${slug}`
                            }
                            value={cfg.toDate}
                            onChange={(e) => updateReportConfig(slug, { toDate: e.target.value })}
                            className="h-[34px] w-full rounded-[3px] border border-[#cfd6dd] px-3 text-[13px]"
                          />
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {isOwnerStmt ? (
                          <>
                            <div>
                              <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                                INCLUDE
                              </div>
                              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#22292f]">
                                <input
                                  type="checkbox"
                                  checked={cfg.includeTransactionDetails}
                                  onChange={(e) =>
                                    updateReportConfig(slug, {
                                      includeTransactionDetails: e.target.checked,
                                    })
                                  }
                                  className="h-4 w-4 rounded border-[#cfd6dd] accent-[#66b376]"
                                />
                                <span>Transaction details</span>
                              </label>
                            </div>
                            <div>
                              <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                                DISPLAY TRANSACTIONS BY
                              </div>
                              <div className="flex items-center gap-5 text-[13px]">
                                {(['Date', 'Additions and subtractions'] as const).map((opt) => (
                                  <label
                                    key={opt}
                                    className="flex cursor-pointer items-center gap-1.5"
                                  >
                                    <input
                                      type="radio"
                                      name={`display-by-${slug}`}
                                      checked={(cfg.displayBy ?? 'Date') === opt}
                                      onChange={() =>
                                        updateReportConfig(slug, { displayBy: opt })
                                      }
                                      className="h-4 w-4 accent-[#66b376]"
                                    />
                                    <span>{opt}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div>
                            <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                              ACCOUNTING BASIS
                            </div>
                            <div className="flex items-center gap-5 text-[13px]">
                              {(['Cash', 'Accrual'] as const).map((b) => (
                                <label key={b} className="flex cursor-pointer items-center gap-1.5">
                                  <input
                                    type="radio"
                                    name={`basis-${slug}`}
                                    checked={cfg.basis === b}
                                    onChange={() => updateReportConfig(slug, { basis: b })}
                                    className="h-4 w-4 accent-[#66b376]"
                                  />
                                  <span>{b}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        )}

                        <div>
                          <label className="mb-1.5 block text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                            REPORT MESSAGE
                          </label>
                          <input
                            type="text"
                            placeholder="Optional message printed on report"
                            value={cfg.reportMessage ?? ''}
                            onChange={(e) =>
                              updateReportConfig(slug, { reportMessage: e.target.value })
                            }
                            className="h-[34px] w-full rounded-[3px] border border-[#cfd6dd] px-3 text-[13px]"
                          />
                        </div>
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: Add attachments (optional) — 2-column split matching 08-wizard-step4-attachments.jpg */}
          {step === 4 && (
            <div data-testid="reports.batched.wizard.step-4" className="space-y-6">
              <div className="text-center">
                <h3 className="text-[24px] font-normal text-[#22292f]">
                  Add attachments (optional)
                </h3>
                <p className="mt-1 text-[13px] text-[#5c6873]">
                  Upload genuine PDF invoices or statements (up to 12 MB) and assign them to
                  properties.
                </p>
              </div>

              {attachmentError && (
                <div
                  role="alert"
                  data-testid="reports.batched.wizard.attachment-error"
                  className="rounded-[4px] border border-[#e3a7a3] bg-[#fdeeed] px-4 py-2.5 text-[13px] text-[#a32c20]"
                >
                  {attachmentError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {/* Left Card: First, add the attachments */}
                <div className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
                  <h4 className="text-[15px] font-medium text-[#22292f]">
                    First, add the attachments
                  </h4>

                  {/* Tabs: Upload files | Select Buildium files */}
                  <div className="mt-3 flex border-b border-[#e2e7ec]">
                    <button
                      type="button"
                      onClick={() => setAttachmentTab('upload')}
                      className={`border-b-2 px-4 py-2 text-[13px] font-medium ${
                        attachmentTab === 'upload'
                          ? 'border-[#66b376] text-[#22292f]'
                          : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
                      }`}
                    >
                      Upload files
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttachmentTab('buildium')}
                      className={`border-b-2 px-4 py-2 text-[13px] font-medium ${
                        attachmentTab === 'buildium'
                          ? 'border-[#66b376] text-[#22292f]'
                          : 'border-transparent text-[#5c6873] hover:text-[#22292f]'
                      }`}
                    >
                      Select Buildium files
                    </button>
                  </div>

                  {attachmentTab === 'upload' ? (
                    <div className="mt-4 space-y-4">
                      <label className="flex cursor-pointer flex-col items-center justify-center rounded-[4px] border-2 border-dashed border-[#c7d2dc] bg-[#fafcfd] px-6 py-8 text-center transition-colors hover:border-[#2974a6] hover:bg-[#f3f8fc]">
                        <Upload className="mb-2.5 h-8 w-8 text-[#7a8793]" />
                        <span className="text-[13.5px] font-medium text-[#2974a6]">
                          Drag and drop PDF files here, or browse
                        </span>
                        <span className="mt-1 text-[11.5px] text-[#6d7985]">
                          Valid .pdf files only · Maximum file size 12 MB
                        </span>
                        <input
                          type="file"
                          accept=".pdf,application/pdf"
                          data-testid="reports.batched.wizard.file-input"
                          onChange={(e) => void handleUploadCustomFile(e)}
                          className="sr-only"
                        />
                      </label>

                      <div className="rounded-[4px] border border-[#dce1e6] bg-[#f8fafb] p-3.5">
                        <div className="mb-2 text-[11.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                          Bundled sanitized training invoice PDF
                        </div>
                        <button
                          type="button"
                          data-testid="reports.batched.wizard.attach-mc101"
                          onClick={() => void handleAddSampleMc101Invoice()}
                          className="inline-flex items-center gap-2 rounded-[4px] border border-[#2974a6] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#2974a6] hover:bg-[#eef6fb]"
                        >
                          <FileText className="h-4 w-4 text-[#c84337]" />
                          <span>Attach MC-101-TRAINING-INVOICE.pdf (Real 1-page PDF)</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <div className="rounded-[4px] border border-[#dce1e6] p-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <FileText className="h-4 w-4 text-[#c84337]" />
                            <div>
                              <div className="text-[13px] font-medium text-[#22292f]">
                                {MC101_INVOICE_FILENAME}
                              </div>
                              <div className="text-[11.5px] text-[#5c6873]">
                                Sanitized training invoice · 1 page · 2.3 KB
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleAddSampleMc101Invoice()}
                            className="rounded-[3px] border border-[#2974a6] px-3 py-1.5 text-[12px] font-medium text-[#2974a6] hover:bg-[#eef6fb]"
                          >
                            Attach
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Card: Then, place and assign the attachments */}
                <div className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
                  <h4 className="text-[15px] font-medium text-[#22292f]">
                    Then, place and assign the attachments
                  </h4>

                  <div className="mt-4">
                    <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                      PLACE ATTACHMENTS
                    </div>
                    <div className="space-y-1.5 text-[13px] text-[#22292f]">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name="attachment-placement"
                          checked={defaultPlacement === 'end'}
                          onChange={() => updateGlobalPlacement('end')}
                          className="h-4 w-4 accent-[#66b376]"
                        />
                        <span>At the end of a batch</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name="attachment-placement"
                          checked={defaultPlacement === 'beginning'}
                          onChange={() => updateGlobalPlacement('beginning')}
                          className="h-4 w-4 accent-[#66b376]"
                        />
                        <span>At the beginning of a batch</span>
                      </label>
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="mb-2 text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                      ASSIGN THE ATTACHMENTS TO PROPERTIES
                    </div>

                    {attachments.length === 0 ? (
                      <div className="rounded-[4px] border border-dashed border-[#cfd6dd] bg-[#fafbfc] px-4 py-7 text-center text-[12.5px] text-[#6d7985]">
                        No attachments added yet. Upload a PDF or attach MC-101 on the left.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {attachments.map((att) => (
                          <div
                            key={att.id}
                            data-testid={`reports.batched.wizard.attachment.${att.name}`}
                            className="space-y-2 rounded-[4px] border border-[#dce1e6] bg-[#fafbfc] p-3 text-[12.5px]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 shrink-0 text-[#c84337]" />
                                <div>
                                  <div className="font-medium text-[#22292f]">{att.name}</div>
                                  <div className="text-[11px] text-[#5c6873]">
                                    {att.pageCount ?? 1}{' '}
                                    {(att.pageCount ?? 1) === 1 ? 'page' : 'pages'} ·{' '}
                                    {att.sizeBytes
                                      ? `${(att.sizeBytes / 1024).toFixed(1)} KB`
                                      : 'PDF'}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove ${att.name}`}
                                onClick={() =>
                                  setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                                }
                                className="rounded p-1 text-[#7a8793] hover:bg-[#fdeeed] hover:text-[#c93b2b]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <select
                              aria-label={`Assign property for ${att.name}`}
                              data-testid={`reports.batched.wizard.attachment-property.${att.name}`}
                              value={att.propertyId}
                              onChange={(e) =>
                                setAttachments((prev) =>
                                  prev.map((a) =>
                                    a.id === att.id ? { ...a, propertyId: e.target.value } : a
                                  )
                                )
                              }
                              className="h-[32px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-[12.5px]"
                            >
                              {selectedPropertyIds.map((pid) => (
                                <option key={pid} value={pid}>
                                  {properties.find((p) => p.id === pid)?.name ?? pid}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Review batches — 2-column split matching 09-wizard-step5-review.jpg */}
          {step === 5 && (
            <div data-testid="reports.batched.wizard.step-5" className="space-y-6">
              <div className="text-center">
                <h3 className="text-[24px] font-normal text-[#22292f]">Review batches</h3>
                <p className="mt-1 text-[13px] text-[#5c6873]">
                  Review the reports and attachments assigned to each property ({computedPageCount}{' '}
                  total pages).
                </p>
              </div>

              <div className="grid grid-cols-1 overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white md:grid-cols-[260px_1fr]">
                {/* Left entities sidebar */}
                <aside className="border-b border-[#e2e7ec] bg-[#f8fafb] md:border-r md:border-b-0">
                  <div className="border-b border-[#e2e7ec] px-4 py-3 text-[12.5px] font-semibold text-[#22292f]">
                    All entities ({selectedPropertyIds.length})
                  </div>
                  <div className="divide-y divide-[#ebeff2]">
                    {selectedPropertyIds.map((pid) => {
                      const prop = properties.find((p) => p.id === pid);
                      const active = pid === effectiveReviewPropertyId;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setActiveReviewPropertyId(pid)}
                          className={`flex w-full items-center justify-between px-4 py-3 text-left text-[13px] ${
                            active
                              ? 'border-l-[3px] border-l-[#66b376] bg-white font-semibold text-[#22292f]'
                              : 'text-[#46535f] hover:bg-[#f1f4f7]'
                          }`}
                        >
                          <span>{prop?.name ?? pid}</span>
                        </button>
                      );
                    })}
                  </div>
                </aside>

                {/* Right property batch contents */}
                <div className="p-5">
                  <div className="mb-1 text-[16px] font-medium text-[#22292f]">
                    Batch for {effectiveReviewProperty?.name ?? effectiveReviewPropertyId}
                  </div>
                  <div className="mb-4 text-[12px] text-[#5c6873]">
                    Click and drag to reorder reports in this batch.
                  </div>

                  <div className="space-y-2.5">
                    {attachments
                      .filter(
                        (a) =>
                          a.propertyId === effectiveReviewPropertyId && a.placement === 'beginning'
                      )
                      .map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between rounded-[4px] border border-[#dce1e6] bg-[#fafcfd] px-4 py-3 text-[13px]"
                        >
                          <span className="flex items-center gap-2.5 font-medium text-[#22292f]">
                            <FileText className="h-4 w-4 text-[#c84337]" />
                            <span>{att.name}</span>
                          </span>
                          <span className="text-[11.5px] text-[#5c6873]">
                            Attachment (Beginning · {att.pageCount ?? 1}p)
                          </span>
                        </div>
                      ))}

                    {selectedReportSlugs.map((slug) => {
                      const meta = AVAILABLE_BATCH_REPORTS.find((r) => r.slug === slug);
                      const cfg =
                        reportConfigs[slug] ?? DEFAULT_REPORT_CONFIGS['rental-owner-statement'];
                      return (
                        <div
                          key={slug}
                          className="flex items-center justify-between rounded-[4px] border border-[#dce1e6] bg-white px-4 py-3 text-[13px]"
                        >
                          <span className="flex items-center gap-2.5 font-medium text-[#22292f]">
                            <GripVertical className="h-4 w-4 text-[#8a96a3]" />
                            <span>{meta?.title ?? slug}</span>
                          </span>
                          <span className="text-[11.5px] text-[#5c6873]">
                            {cfg.fromDate} – {cfg.toDate} · {cfg.basis}
                          </span>
                        </div>
                      );
                    })}

                    {attachments
                      .filter(
                        (a) => a.propertyId === effectiveReviewPropertyId && a.placement === 'end'
                      )
                      .map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between rounded-[4px] border border-[#dce1e6] bg-[#fafcfd] px-4 py-3 text-[13px]"
                        >
                          <span className="flex items-center gap-2.5 font-medium text-[#22292f]">
                            <FileText className="h-4 w-4 text-[#c84337]" />
                            <span>{att.name}</span>
                          </span>
                          <span className="text-[11.5px] text-[#5c6873]">
                            Attachment (End · {att.pageCount ?? 1}p)
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: Export reports — two large visual cards matching 10-wizard-step6-export.jpg */}
          {step === 6 && (
            <div data-testid="reports.batched.wizard.step-6" className="space-y-6">
              <div className="text-center">
                <h3 className="text-[24px] font-normal text-[#22292f]">Export reports</h3>
                <p className="mt-1 text-[13px] text-[#5c6873]">
                  Select how you would like your batched reports organized when downloaded.
                </p>
              </div>

              <div className="mx-auto grid max-w-[780px] grid-cols-1 gap-6 sm:grid-cols-2">
                <label
                  data-testid="reports.batched.wizard.mode.consolidated"
                  className={`flex cursor-pointer flex-col items-center rounded-[4px] border-2 px-6 py-8 text-center transition-colors ${
                    exportMode === 'consolidated'
                      ? 'border-[#66b376] bg-[#f4fbf6]'
                      : 'border-[#dce1e6] bg-white hover:border-[#b7c4cf]'
                  }`}
                >
                  <input
                    type="radio"
                    name="batch-export-mode"
                    checked={exportMode === 'consolidated'}
                    onChange={() => setExportMode('consolidated')}
                    className="sr-only"
                  />
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#e8f2f9] text-[#2974a6]">
                    <FileText className="h-8 w-8" />
                  </div>
                  <div className="text-[16px] font-semibold text-[#22292f]">Consolidated PDFs</div>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#5c6873]">
                    Organize reports into one PDF per property.
                  </p>
                </label>

                <label
                  data-testid="reports.batched.wizard.mode.separate"
                  className={`flex cursor-pointer flex-col items-center rounded-[4px] border-2 px-6 py-8 text-center transition-colors ${
                    exportMode === 'separate'
                      ? 'border-[#66b376] bg-[#f4fbf6]'
                      : 'border-[#dce1e6] bg-white hover:border-[#b7c4cf]'
                  }`}
                >
                  <input
                    type="radio"
                    name="batch-export-mode"
                    checked={exportMode === 'separate'}
                    onChange={() => setExportMode('separate')}
                    className="sr-only"
                  />
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#e8f2f9] text-[#2974a6]">
                    <FolderOpen className="h-8 w-8" />
                  </div>
                  <div className="text-[16px] font-semibold text-[#22292f]">Separate PDFs</div>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#5c6873]">
                    Organize reports into folders by property.
                  </p>
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Dark Navy Bar with green top accent matching Buildium wizard screenshots */}
      <div className="flex h-[64px] shrink-0 items-center justify-between border-t-[3px] border-[#66b376] bg-[#14364d] px-8 text-white">
        <div>
          {step > 1 && (
            <button
              type="button"
              data-testid="reports.batched.wizard.action.back"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="h-[36px] rounded-[4px] bg-white px-5 text-[13px] font-medium text-[#22292f] hover:bg-[#edf1f4]"
            >
              Back
            </button>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 text-[13px] font-semibold text-white hover:text-[#bfd0de]"
          >
            Cancel
          </button>

          {step < 6 ? (
            <button
              type="button"
              data-testid="reports.batched.wizard.action.next"
              onClick={handleNext}
              className="h-[36px] rounded-[4px] bg-[#66b376] px-6 text-[13px] font-medium text-white hover:bg-[#55a265]"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              disabled={isGenerating}
              data-testid="reports.batched.wizard.action.generate"
              onClick={() => void handleGenerate()}
              className="h-[36px] rounded-[4px] bg-[#66b376] px-6 text-[13px] font-medium text-white hover:bg-[#55a265] disabled:opacity-60"
            >
              {isGenerating ? 'Generating…' : 'Generate'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
