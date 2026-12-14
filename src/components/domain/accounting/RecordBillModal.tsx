import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  FileText,
  Info,
  Paperclip,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { usePracticeStore } from '../../../store/usePracticeStore';
import type { BillAttachment, BillLineItem, VendorBill } from '../../../types/domain';
import { Checkbox, DateInput, TextInput } from '../../primitives/FormControls';
import { Tooltip } from '../../primitives/Tooltip';
import { AlertBanner } from '../../primitives/AlertBanner';
import { formatCurrency } from '../../../utils/formatters';
import {
  EXPENSE_ACCOUNTS,
  formatSandboxToday,
  getNextBillNumber,
  isBillOverdue,
} from '../../../utils/accounting';
import {
  MAX_BILL_ATTACHMENTS,
  persistBillAttachmentBytes,
  validateBillAttachmentCandidate,
} from '../../../utils/billAttachments';
import { deleteArtifactBytes, formatExactFileSize } from '../../../utils/documentBlobStore';
import { captureAsyncAccessContext, isAsyncAccessContextValid } from '../../../utils/roleIsolation';

interface RecordBillModalProps {
  onClose: () => void;
  onSavedView?: (bill: VendorBill) => void;
}

interface BillLineDraft {
  id: string;
  propertyId: string;
  unitId: string;
  accountId: string;
  description: string;
  amount: string;
}

interface StagedBillAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  sizeBytes: number;
}

function createBlankLine(index: number): BillLineDraft {
  return {
    id: `draft-li-${Date.now()}-${index}`,
    propertyId: '',
    unitId: '',
    accountId: '',
    description: '',
    amount: '',
  };
}

function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[$,\s]/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

export const RecordBillModal: React.FC<RecordBillModalProps> = ({
  onClose,
  onSavedView,
}) => {
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const vendors = useAppStore((s) => s.vendors);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const addVendorBill = useAppStore((s) => s.addVendorBill);

  const practiceMode = usePracticeStore((s) => s.mode);
  const activeLessonId = usePracticeStore((s) => s.activeLessonId);

  const today = useMemo(() => formatSandboxToday(), []);

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [date, setDate] = useState<string>(today);
  const [dueDate, setDueDate] = useState<string>(today);
  const [vendorQuery, setVendorQuery] = useState<string>('');
  const [selectedVendorId, setSelectedVendorId] = useState<string>('');
  const [vendorDropdownOpen, setVendorDropdownOpen] = useState<boolean>(false);
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [memo, setMemo] = useState<string>('');
  const [applyMarkups, setApplyMarkups] = useState<boolean>(false);
  const [lines, setLines] = useState<BillLineDraft[]>(() => [
    createBlankLine(0),
    createBlankLine(1),
    createBlankLine(2),
  ]);
  const [error, setError] = useState<string | null>(null);
  const [stagedFiles, setStagedFiles] = useState<StagedBillAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const vendorBoxRef = useRef<HTMLDivElement>(null);
  const vendorInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const suppressDropdownOpenRef = useRef<boolean>(false);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (vendorBoxRef.current && !vendorBoxRef.current.contains(e.target as Node)) {
        setVendorDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filteredVendors = useMemo(() => {
    const q = vendorQuery.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter((v) => v.name.toLowerCase().includes(q));
  }, [vendors, vendorQuery]);

  const resolvedVendorId = useMemo(() => {
    if (selectedVendorId) return selectedVendorId;
    const exactMatch = vendors.find(
      (v) => v.name.toLowerCase() === vendorQuery.trim().toLowerCase()
    );
    return exactMatch?.id ?? '';
  }, [selectedVendorId, vendors, vendorQuery]);

  const totalAmount = useMemo(() => {
    const sum = lines.reduce((acc, row) => acc + parseAmount(row.amount), 0);
    return Math.round(sum * 100) / 100;
  }, [lines]);

  const validLines = useMemo(
    () =>
      lines.filter(
        (row) => row.propertyId !== '' && row.accountId !== '' && parseAmount(row.amount) > 0
      ),
    [lines]
  );

  const isFormValid =
    date.trim().length > 0 &&
    dueDate.trim().length > 0 &&
    Boolean(resolvedVendorId) &&
    validLines.length > 0;

  const handleSelectVendorOption = (vendorId: string, vendorName: string) => {
    setSelectedVendorId(vendorId);
    setVendorQuery(vendorName);
    setVendorDropdownOpen(false);
    setError(null);

    // Dispatch a native input event on the vendor combobox input so passive Practice Mode
    // validation registers the completed selection ('Sample vendor') cleanly.
    const inputEl = vendorInputRef.current;
    if (inputEl) {
      suppressDropdownOpenRef.current = true;
      const nativeSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      nativeSetter?.call(inputEl, vendorName);
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  const updateLine = (index: number, patch: Partial<BillLineDraft>) => {
    setError(null);
    setLines((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const handleAddLines = () => {
    setLines((prev) => [...prev, createBlankLine(prev.length)]);
  };

  const handleRemoveLine = (index: number) => {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)));
  };

  const handleStageFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAttachmentError(null);
    const additions: StagedBillAttachment[] = [];
    let currentCount = stagedFiles.length;

    for (const file of Array.from(fileList)) {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const check = validateBillAttachmentCandidate(file.name, bytes, currentCount);
      if (!check.ok) {
        setAttachmentError(check.error);
        break;
      }
      additions.push({
        id: `staged-bill-att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        bytes,
        sizeBytes: bytes.byteLength,
      });
      currentCount += 1;
    }

    if (additions.length > 0) {
      setStagedFiles((prev) => [...prev, ...additions]);
    }
    if (attachmentInputRef.current) {
      attachmentInputRef.current.value = '';
    }
  };

  const resetForm = () => {
    setDate(today);
    setDueDate(today);
    setVendorQuery('');
    setSelectedVendorId('');
    setVendorDropdownOpen(false);
    setReferenceNumber('');
    setMemo('');
    setApplyMarkups(false);
    setLines([createBlankLine(0), createBlankLine(1), createBlankLine(2)]);
    setStagedFiles([]);
    setAttachmentError(null);
    setError(null);
  };

  const handleSave = async (mode: 'save' | 'save-view' | 'save-another') => {
    if (isSaving) return;
    if (!date.trim()) {
      setError('Date is required.');
      return;
    }
    if (!dueDate.trim()) {
      setError('Due date is required.');
      return;
    }
    if (!resolvedVendorId) {
      setError('Select a vendor in PAY TO.');
      return;
    }
    if (validLines.length === 0) {
      setError('Enter at least one line item with property, account, and amount greater than $0.00.');
      return;
    }

    const nextNum = getNextBillNumber(vendorBills);
    const billId = `bill-${nextNum}`;
    const billLineItems: BillLineItem[] = validLines.map((row, idx) => ({
      id: `li-${nextNum}-${idx + 1}`,
      propertyId: row.propertyId,
      unitId: row.unitId || 'property-level',
      accountId: row.accountId,
      description: row.description.trim(),
      amount: parseAmount(row.amount),
    }));

    const computedTotal =
      Math.round(billLineItems.reduce((sum, li) => sum + li.amount, 0) * 100) / 100;

    let persistedAttachments: BillAttachment[] | undefined;

    if (stagedFiles.length > 0) {
      setIsSaving(true);
      setError(null);
      setAttachmentError(null);
      const ctx = captureAsyncAccessContext(useAppStore.getState());
      const writtenArtifactIds: string[] = [];

      try {
        if (ctx.portalRole !== 'staff') {
          throw new Error('Bill attachments can only be saved in Staff View.');
        }
        const savedList: BillAttachment[] = [];
        for (const staged of stagedFiles) {
          const saved = await persistBillAttachmentBytes({
            billId,
            fileName: staged.fileName,
            bytes: staged.bytes,
            mimeType: staged.mimeType,
            environmentId: ctx.environmentId,
            propertyId: billLineItems[0]?.propertyId ?? null,
            unitId: billLineItems[0]?.unitId ?? null,
            uploadedAt: date.trim(),
          });
          writtenArtifactIds.push(saved.artifactId);
          savedList.push(saved);
        }

        if (!isAsyncAccessContextValid(ctx, useAppStore.getState())) {
          for (const artifactId of writtenArtifactIds) {
            await deleteArtifactBytes(artifactId, ctx.environmentId);
          }
          setError('Environment or role changed during attachment upload. Bill was not saved.');
          setIsSaving(false);
          return;
        }
        persistedAttachments = savedList;
      } catch (err) {
        for (const artifactId of writtenArtifactIds) {
          await deleteArtifactBytes(artifactId, ctx.environmentId);
        }
        const message =
          err instanceof Error ? err.message : 'Failed to durably save bill attachments.';
        setAttachmentError(message);
        setError(message);
        setIsSaving(false);
        return;
      } finally {
        setIsSaving(false);
      }
    }

    const newBill: VendorBill = {
      id: billId,
      date: date.trim(),
      dueDate: dueDate.trim(),
      vendorId: resolvedVendorId,
      referenceNumber: referenceNumber.trim(),
      memo: memo.trim(),
      applyMarkups,
      status: isBillOverdue(dueDate.trim()) ? 'Overdue' : 'Due',
      hasAlert: false,
      lineItems: billLineItems,
      totalAmount: computedTotal,
      ...(persistedAttachments && persistedAttachments.length > 0
        ? { attachments: persistedAttachments }
        : {}),
    };

    addVendorBill(newBill);

    if (mode === 'save-another') {
      resetForm();
      return;
    }

    if (mode === 'save-view') {
      onSavedView?.(newBill);
    }

    onClose();
  };

  const footerLeftPadding =
    practiceMode === 'practice' && activeLessonId ? 'pl-[448px]' : 'pl-[292px]';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Record bill"
      data-testid="accounting.bill-modal"
      className="fixed inset-0 z-[55] flex flex-col bg-white"
    >
      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Attachment Pane (30% width when expanded) */}
        <aside
          className={`relative flex shrink-0 flex-col border-r border-[#dce1e6] bg-[#f4f6f8] transition-all ${
            leftCollapsed ? 'w-[42px]' : 'w-[30%] min-w-[270px] max-w-[400px]'
          }`}
        >
          <button
            type="button"
            aria-label={leftCollapsed ? 'Expand attachment panel' : 'Collapse attachment panel'}
            onClick={() => setLeftCollapsed((c) => !c)}
            className="absolute top-3 right-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#d4dbe1] bg-white text-[#5c6873] hover:bg-[#edf1f4] hover:text-[#22292f]"
          >
            {leftCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>

          {!leftCollapsed && (
            <div className="flex flex-1 flex-col overflow-y-auto px-5 py-10">
              <div className="flex flex-col items-center text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#e6edf2] text-[#5b7185]">
                  <CloudUpload className="h-6 w-6" />
                </div>
                <h3 className="text-[14px] font-semibold text-[#22292f]">
                  Upload and view your attachment here!
                </h3>
                <p className="mt-1.5 text-[12px] text-[#6d7a87]">
                  Limited to {MAX_BILL_ATTACHMENTS} files. Max file size is 20MB.
                </p>

                <div
                  data-testid="accounting.bill-modal.attachment-dropzone"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    void handleStageFiles(e.dataTransfer.files);
                  }}
                  className={`mt-5 flex h-[112px] w-full flex-col items-center justify-center rounded-[4px] border border-dashed px-4 text-[13px] text-[#6d7a87] transition-colors ${
                    isDragOver
                      ? 'border-[#66b376] bg-[#f0f9f2]'
                      : 'border-[#b6c2cc] bg-white'
                  }`}
                >
                  <span>
                    Drag &amp; drop files here or{' '}
                    <button
                      type="button"
                      data-testid="accounting.bill-modal.attachment-browse"
                      disabled={isSaving}
                      onClick={() => attachmentInputRef.current?.click()}
                      className="cursor-pointer font-medium text-[#66b376] underline hover:text-[#4c965c]"
                    >
                      browse
                    </button>
                  </span>
                  <input
                    ref={attachmentInputRef}
                    type="file"
                    multiple
                    data-testid="accounting.bill-modal.input.attachments"
                    onChange={(e) => {
                      void handleStageFiles(e.target.files);
                    }}
                    className="sr-only"
                  />
                </div>
              </div>

              {attachmentError && (
                <div
                  data-testid="accounting.bill-modal.attachment-error"
                  className="mt-3 rounded-[4px] border border-[#f2c4bc] bg-[#fdf2f0] px-3 py-2 text-left text-[12px] text-[#b42c17]"
                >
                  {attachmentError}
                </div>
              )}

              {stagedFiles.length > 0 && (
                <div
                  data-testid="accounting.bill-modal.staged-attachments"
                  className="mt-4 space-y-2 text-left"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                    <span className="inline-flex items-center gap-1">
                      <Paperclip className="h-3.5 w-3.5" />
                      Staged files ({stagedFiles.length}/{MAX_BILL_ATTACHMENTS})
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {stagedFiles.map((file) => (
                      <li
                        key={file.id}
                        data-testid={`accounting.bill-modal.staged-file.${file.fileName}`}
                        className="flex items-center justify-between gap-2 rounded-[4px] border border-[#dce1e6] bg-white px-2.5 py-2 text-[12px]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-[#2974a6]" />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#22292f]">
                              {file.fileName}
                            </div>
                            <div className="text-[11px] text-[#6d7a87]">
                              {formatExactFileSize(file.sizeBytes)} · Persisted on Save
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isSaving}
                          aria-label={`Remove ${file.fileName}`}
                          onClick={() =>
                            setStagedFiles((prev) => prev.filter((f) => f.id !== file.id))
                          }
                          className="rounded p-1 text-[#8996a3] hover:bg-[#f2f5f7] hover:text-[#c93018]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </aside>

        {/* Right Form Pane (70% width) */}
        <div className="flex min-w-0 flex-1 flex-col bg-white">
          {/* Header Row: title "Record bill" left, [X] right */}
          <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-6">
            <h2 className="text-[17px] font-semibold text-[#22292f]">Record bill</h2>
            <button
              type="button"
              disabled={isSaving}
              aria-label="Close Record bill"
              data-testid="accounting.bill-modal.action.close"
              onClick={onClose}
              className="rounded-[4px] p-1.5 text-[#7a8793] transition-colors hover:bg-[#e7ecf0] hover:text-[#22292f] disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable Form Content */}
          <div className="flex-1 overflow-y-auto px-8 py-6">
            <div className="max-w-[920px] space-y-5">
              {error && <AlertBanner variant="error" message={error} />}

              {/* Dates row */}
              <div className="flex flex-wrap items-end gap-4">
                <DateInput
                  label="DATE"
                  requiredMark
                  value={date}
                  onChange={(val) => {
                    setDate(val);
                    setError(null);
                  }}
                  testId="accounting.bill-modal.input.date"
                  className="w-[165px]"
                />

                <DateInput
                  label="DUE"
                  requiredMark
                  value={dueDate}
                  onChange={(val) => {
                    setDueDate(val);
                    setError(null);
                  }}
                  testId="accounting.bill-modal.input.due-date"
                  className="w-[165px]"
                />
              </div>

              {/* PAY TO vendor combobox */}
              <div className="max-w-[440px]">
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  PAY TO<span className="ml-0.5 text-[#c93018]">*</span>
                </label>
                <div ref={vendorBoxRef} className="relative">
                  <div className="relative flex items-center">
                    <input
                      ref={vendorInputRef}
                      type="text"
                      role="combobox"
                      aria-expanded={vendorDropdownOpen}
                      aria-autocomplete="list"
                      placeholder="Select a Vendor..."
                      data-testid="accounting.bill-modal.select.vendor"
                      value={vendorQuery}
                      onFocus={() => setVendorDropdownOpen(true)}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setVendorQuery(nextVal);
                        if (suppressDropdownOpenRef.current) {
                          suppressDropdownOpenRef.current = false;
                        } else {
                          setVendorDropdownOpen(true);
                        }
                        setError(null);
                        const match = vendors.find(
                          (v) => v.name.toLowerCase() === nextVal.trim().toLowerCase()
                        );
                        setSelectedVendorId(match ? match.id : '');
                      }}
                      className="h-[38px] w-full rounded-[4px] border border-[#d4dbe1] bg-white pr-9 pl-3 text-[13px] text-[#22292f] placeholder-[#8996a3] outline-none transition-colors focus:border-[#66b376]"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Toggle vendor options"
                      onClick={() => setVendorDropdownOpen((o) => !o)}
                      className="absolute right-2.5 text-[#7a8793] hover:text-[#22292f]"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>

                  {vendorDropdownOpen && (
                    <div
                      role="listbox"
                      className="absolute left-0 z-50 mt-1 max-h-[200px] w-full overflow-y-auto rounded-[4px] border border-[#d4dbe1] bg-white py-1 shadow-[0_6px_18px_rgba(16,38,56,0.14)]"
                    >
                      {filteredVendors.length === 0 ? (
                        <div className="px-3 py-2 text-[12.5px] text-[#7a8793]">
                          No matching vendors
                        </div>
                      ) : (
                        filteredVendors.map((vendor) => (
                          <button
                            key={vendor.id}
                            type="button"
                            role="option"
                            aria-selected={resolvedVendorId === vendor.id}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelectVendorOption(vendor.id, vendor.name)}
                            className={`block w-full px-3 py-2 text-left text-[13px] transition-colors ${
                              resolvedVendorId === vendor.id
                                ? 'bg-[#eff3f6] font-medium text-[#22292f]'
                                : 'text-[#22292f] hover:bg-[#f4f7f9]'
                            }`}
                          >
                            {vendor.name}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Links under PAY TO */}
                <div className="mt-2 flex items-center gap-4 text-[12.5px]">
                  <button
                    type="button"
                    disabled={!resolvedVendorId}
                    onClick={() => {
                      // No-op in Chunk 4
                    }}
                    className={`inline-flex items-center gap-1 font-medium ${
                      resolvedVendorId
                        ? 'text-[#2974a6] hover:underline'
                        : 'cursor-not-allowed text-[#a2aeb9]'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Work Order</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      // No-op in Chunk 4
                    }}
                    className="inline-flex items-center gap-1 font-medium text-[#2974a6] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add vendor</span>
                  </button>
                </div>
              </div>

              {/* Reference Number */}
              <TextInput
                label="REFERENCE NUMBER"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                testId="accounting.bill-modal.input.ref-no"
                className="max-w-[260px]"
              />

              {/* Memo */}
              <TextInput
                label="MEMO"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                testId="accounting.bill-modal.input.memo"
                className="max-w-[540px]"
              />

              {/* Item details heading + Apply bill markups */}
              <div className="space-y-2.5 pt-2">
                <h3 className="text-[14.5px] font-semibold text-[#22292f]">Item details</h3>
                <div className="flex items-center gap-2">
                <Checkbox
                  label="Apply bill markups"
                  checked={applyMarkups}
                  onChange={setApplyMarkups}
                  testId="accounting.bill-modal.checkbox.apply-markups"
                />
                <Tooltip content="Bill markups automatically apply when this bill is saved.">
                  <span
                    tabIndex={0}
                    aria-label="Bill markups information"
                    className="inline-flex cursor-help items-center text-[#7a8793] hover:text-[#22292f]"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </span>
                  </Tooltip>
                </div>
              </div>

              {/* Item details table */}
              <div className="pt-2">
                <div className="overflow-x-auto rounded-[4px] border border-[#dce1e6] bg-white">
                  <table
                    data-testid="accounting.bill-modal.table"
                    className="w-full min-w-[720px] border-collapse text-left text-[13px]"
                  >
                    <thead>
                      <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#46535f] uppercase">
                        <th className="w-[24%] border-r border-[#e5eaef] px-3 py-2.5">
                          PROPERTY OR COMPANY
                        </th>
                        <th className="w-[18%] border-r border-[#e5eaef] px-3 py-2.5">UNIT</th>
                        <th className="w-[19%] border-r border-[#e5eaef] px-3 py-2.5">ACCOUNT</th>
                        <th className="w-[23%] border-r border-[#e5eaef] px-3 py-2.5">
                          DESCRIPTION
                        </th>
                        <th className="w-[13%] px-3 py-2.5 text-right">AMOUNT</th>
                        <th className="w-[34px] px-1 py-2.5" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e8edf1]">
                      {lines.map((row, idx) => (
                        <tr key={row.id} className="bg-white">
                          <td className="border-r border-[#eff2f5] p-2">
                            <select
                              aria-label={`Row ${idx + 1} property or company`}
                              data-testid={`accounting.bill-modal.row.${idx}.property`}
                              value={row.propertyId}
                              onChange={(e) =>
                                updateLine(idx, { propertyId: e.target.value })
                              }
                              className="h-[34px] w-full rounded-[3px] border border-[#d4dbe1] bg-white px-2 text-[12.5px] text-[#22292f] outline-none focus:border-[#66b376]"
                            >
                              <option value="">Select a property or company</option>
                              {properties.map((prop) => (
                                <option key={prop.id} value={prop.id}>
                                  {prop.name}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="border-r border-[#eff2f5] p-2">
                            <select
                              aria-label={`Row ${idx + 1} unit`}
                              data-testid={`accounting.bill-modal.row.${idx}.unit`}
                              value={row.unitId}
                              onChange={(e) => updateLine(idx, { unitId: e.target.value })}
                              className="h-[34px] w-full rounded-[3px] border border-[#d4dbe1] bg-white px-2 text-[12.5px] text-[#22292f] outline-none focus:border-[#66b376]"
                            >
                              <option value="">Select a unit</option>
                              <option value="property-level">Property level</option>
                              {units
                                .filter((u) => !row.propertyId || u.propertyId === row.propertyId)
                                .map((unit) => (
                                  <option key={unit.id} value={unit.id}>
                                    {unit.label}
                                  </option>
                                ))}
                            </select>
                          </td>

                          <td className="border-r border-[#eff2f5] p-2">
                            <select
                              aria-label={`Row ${idx + 1} account`}
                              data-testid={`accounting.bill-modal.row.${idx}.account`}
                              value={row.accountId}
                              onChange={(e) =>
                                updateLine(idx, { accountId: e.target.value })
                              }
                              className="h-[34px] w-full rounded-[3px] border border-[#d4dbe1] bg-white px-2 text-[12.5px] text-[#22292f] outline-none focus:border-[#66b376]"
                            >
                              <option value="">Select an account</option>
                              {EXPENSE_ACCOUNTS.map((acct) => (
                                <option key={acct.id} value={acct.id}>
                                  {acct.name}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="border-r border-[#eff2f5] p-2">
                            <input
                              type="text"
                              aria-label={`Row ${idx + 1} description`}
                              data-testid={`accounting.bill-modal.row.${idx}.description`}
                              value={row.description}
                              onChange={(e) =>
                                updateLine(idx, { description: e.target.value })
                              }
                              className="h-[34px] w-full rounded-[3px] border border-[#d4dbe1] bg-white px-2.5 text-[12.5px] text-[#22292f] outline-none focus:border-[#66b376]"
                            />
                          </td>

                          <td className="p-2">
                            <input
                              type="text"
                              aria-label={`Row ${idx + 1} amount`}
                              data-testid={`accounting.bill-modal.row.${idx}.amount`}
                              placeholder="$0.00"
                              value={row.amount}
                              onChange={(e) => updateLine(idx, { amount: e.target.value })}
                              className="h-[34px] w-full rounded-[3px] border border-[#d4dbe1] bg-white px-2.5 text-right text-[12.5px] text-[#22292f] placeholder-[#8996a3] outline-none focus:border-[#66b376]"
                            />
                          </td>

                          <td className="px-1.5 py-2 text-center">
                            {lines.length > 1 && (
                              <button
                                type="button"
                                aria-label={`Remove line ${idx + 1}`}
                                onClick={() => handleRemoveLine(idx)}
                                className="rounded p-1 text-[#8996a3] hover:bg-[#f2f5f7] hover:text-[#22292f]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Add lines link */}
                <div className="mt-2.5">
                  <button
                    type="button"
                    data-testid="accounting.bill-modal.action.add-lines"
                    onClick={handleAddLines}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2974a6] hover:underline"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add lines</span>
                  </button>
                </div>

                {/* Blue Total Bill Amount Bar */}
                <div
                  data-testid="accounting.bill-modal.summary.total"
                  className="mt-4 flex items-center justify-end rounded-[3px] bg-[#2c7fb8] px-5 py-3.5 text-[14px] font-semibold text-white"
                >
                  Total bill amount: {formatCurrency(totalAmount)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dark Footer */}
      <div
        className={`flex h-[68px] shrink-0 items-center gap-3 bg-[#14364d] pr-8 ${footerLeftPadding}`}
      >
        <button
          type="button"
          disabled={isSaving}
          data-testid="accounting.bill-modal.action.save"
          onClick={() => void handleSave('save')}
          className="h-[38px] rounded-[4px] bg-[#66b376] px-6 text-[13px] font-medium text-white transition-colors hover:bg-[#56a366] disabled:opacity-60"
        >
          {isSaving ? 'Saving...' : 'Save'}
        </button>

        <button
          type="button"
          disabled={isSaving}
          data-testid="accounting.bill-modal.action.save-view"
          onClick={() => void handleSave('save-view')}
          className="h-[38px] rounded-[4px] bg-white px-4 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#edf1f4] disabled:opacity-60"
        >
          Save &amp; View
        </button>

        <button
          type="button"
          disabled={isSaving}
          data-testid="accounting.bill-modal.action.save-add-another"
          onClick={() => void handleSave('save-another')}
          className="h-[38px] rounded-[4px] bg-white px-4 text-[13px] font-medium text-[#22292f] transition-colors hover:bg-[#edf1f4] disabled:opacity-60"
        >
          Save &amp; Add another
        </button>

        <button
          type="button"
          data-testid="accounting.bill-modal.action.save-draft"
          disabled
          className="h-[38px] cursor-not-allowed rounded-[4px] bg-white px-4 text-[13px] font-medium text-[#22292f] opacity-50"
        >
          Save draft
        </button>

        <button
          type="button"
          disabled={isSaving}
          data-testid="accounting.bill-modal.action.cancel"
          onClick={onClose}
          className="px-3 py-2 text-[13px] font-semibold text-white transition-colors hover:text-[#bfd0de] disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </div>,
    document.body
  );
};
