import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Info, Plus } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { AlertBanner } from '../../components/primitives/AlertBanner';
import { useAppStore } from '../../store/useAppStore';
import type { TaskPriority, WorkOrderStatus } from '../../types/domain';
import {
  FORM_ERROR_ABOVE_MESSAGE,
  formatUsDateFromIso,
  getOpenTasksForProperty,
  isVendorMissingInsurance,
  MISSING_VENDOR_INSURANCE_WARNING,
  NO_OPEN_TASKS_FOR_PROPERTY_ERROR,
  SCENARIO_TODAY_DATE,
  VENDOR_CATEGORIES,
} from '../../utils/tasksMaintenance';
import { getEligibleStaffMembers } from '../../utils/operationalValidation';

export const AddWorkOrderPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryTaskId = searchParams.get('taskId') ?? '';

  const tasks = useAppStore((s) => s.tasks);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const vendors = useAppStore((s) => s.vendors);
  const staffMembers = useAppStore((s) => s.staffMembers);
  const addVendor = useAppStore((s) => s.addVendor);
  const addWorkOrder = useAppStore((s) => s.addWorkOrder);

  const lockedParentTask = useMemo(
    () => (queryTaskId ? tasks.find((t) => t.id === queryTaskId) ?? null : null),
    [tasks, queryTaskId]
  );

  // Standalone entry mode: 'existing' vs 'create-new-preview'
  const [entryMode, setEntryMode] = useState<'existing' | 'create-new-preview'>('existing');
  const [standalonePropertyId, setStandalonePropertyId] = useState(
    lockedParentTask?.propertyId ?? ''
  );
  const [standaloneUnitId, setStandaloneUnitId] = useState(lockedParentTask?.unitId ?? '');
  const [selectedExistingTaskId, setSelectedExistingTaskId] = useState(lockedParentTask?.id ?? '');
  const [previewNewTaskType, setPreviewNewTaskType] = useState<'Contact request' | 'To do'>(
    'Contact request'
  );

  const effectiveTask = useMemo(() => {
    if (lockedParentTask) return lockedParentTask;
    if (entryMode === 'existing' && selectedExistingTaskId) {
      return tasks.find((t) => t.id === selectedExistingTaskId) ?? null;
    }
    return null;
  }, [lockedParentTask, entryMode, selectedExistingTaskId, tasks]);

  const effectivePropertyId = effectiveTask?.propertyId ?? standalonePropertyId;
  const effectiveUnitId = effectiveTask?.unitId ?? standaloneUnitId;

  const openTasksForSelectedProperty = useMemo(
    () => getOpenTasksForProperty(tasks, standalonePropertyId),
    [tasks, standalonePropertyId]
  );

  const standalonePropertyUnits = useMemo(
    () => units.filter((u) => u.propertyId === standalonePropertyId),
    [units, standalonePropertyId]
  );

  const eligibleStaff = useMemo(
    () => getEligibleStaffMembers(staffMembers),
    [staffMembers]
  );

  const defaultStaff = useMemo(
    () => eligibleStaff.find((s) => s.isCurrentUser) ?? eligibleStaff[0] ?? null,
    [eligibleStaff]
  );

  // Work order form state
  const [vendorId, setVendorId] = useState('');
  const [assigneeId, setAssigneeId] = useState(
    lockedParentTask?.assigneeId ?? defaultStaff?.id ?? ''
  );
  const [subject, setSubject] = useState(
    lockedParentTask ? lockedParentTask.subject : ''
  );
  const [workToBePerformed, setWorkToBePerformed] = useState('');
  const [vendorNotes, setVendorNotes] = useState('');
  const [entryAllowed, setEntryAllowed] = useState<'Yes' | 'No' | 'Unknown'>('Unknown');
  const [entryNotes, setEntryNotes] = useState('');
  const [entryContactName, setEntryContactName] = useState('');
  const [entryContactPhone, setEntryContactPhone] = useState('');
  const [status, setStatus] = useState<WorkOrderStatus>('New');
  const [priority, setPriority] = useState<TaskPriority>(
    lockedParentTask?.priority ?? 'Normal'
  );
  const [dueDate, setDueDate] = useState('');
  const [makeVendorPreferred, setMakeVendorPreferred] = useState(false);
  const [sendWorkOrderLinkToVendor, setSendWorkOrderLinkToVendor] = useState(false);

  // Inline Add new vendor modal state (Lesson 15 screenshot 12-fictional-vendor-before-save.png)
  const [showAddVendorModal, setShowAddVendorModal] = useState(false);
  const [newVendorIsCompany, setNewVendorIsCompany] = useState(true);
  const [newVendorCompanyName, setNewVendorCompanyName] = useState('');
  const [newVendorFirstName, setNewVendorFirstName] = useState('');
  const [newVendorLastName, setNewVendorLastName] = useState('');
  const [newVendorCategory, setNewVendorCategory] = useState('Uncategorized');
  const [newVendorEmail, setNewVendorEmail] = useState('');
  const [newVendorPhone, setNewVendorPhone] = useState('');
  const [newVendorError, setNewVendorError] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const selectedVendor = useMemo(
    () => vendors.find((v) => v.id === vendorId) ?? null,
    [vendors, vendorId]
  );

  const showMissingInsuranceWarning = useMemo(
    () => isVendorMissingInsurance(selectedVendor),
    [selectedVendor]
  );

  const effectivePropObj = useMemo(
    () => properties.find((p) => p.id === effectivePropertyId) ?? null,
    [properties, effectivePropertyId]
  );
  const effectiveUnitObj = useMemo(
    () => units.find((u) => u.id === effectiveUnitId) ?? null,
    [units, effectiveUnitId]
  );

  const handleSaveInlineVendor = (e: React.FormEvent) => {
    e.preventDefault();
    const displayName = newVendorIsCompany
      ? newVendorCompanyName.trim()
      : `${newVendorFirstName.trim()} ${newVendorLastName.trim()}`.trim();

    if (!displayName) {
      setNewVendorError(
        newVendorIsCompany ? 'Company name is required.' : 'First and last name are required.'
      );
      return;
    }

    const createdId = `vnd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const res = addVendor({
      id: createdId,
      name: displayName,
      isActive: true,
      isCompany: newVendorIsCompany,
      companyName: newVendorIsCompany ? newVendorCompanyName.trim() : undefined,
      firstName: !newVendorIsCompany ? newVendorFirstName.trim() : undefined,
      lastName: !newVendorIsCompany ? newVendorLastName.trim() : undefined,
      category: newVendorCategory || undefined,
      primaryEmail: newVendorEmail.trim() || undefined,
      primaryPhone: newVendorPhone.trim() || undefined,
      insuranceStatus: 'Missing',
    });

    if (res.ok && res.vendor) {
      setVendorId(res.vendor.id);
      setFieldErrors((prev) => ({ ...prev, vendorId: '' }));
      setShowAddVendorModal(false);
      setNewVendorCompanyName('');
      setNewVendorFirstName('');
      setNewVendorLastName('');
      setNewVendorEmail('');
      setNewVendorPhone('');
      setNewVendorError(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    if (!lockedParentTask && entryMode === 'create-new-preview') {
      setErrorBanner(
        'Preview boundary: Creating a combined task + work order from standalone Add work order was only previewed in the trial. To save a verified linked work order, create the task first (Tasks → Add task) and open its Work orders tab, or switch to Add to existing task.'
      );
      return;
    }

    const errors: Record<string, string> = {};
    if (!effectiveTask) {
      errors.taskId = 'Select an existing open task before saving.';
    }
    if (!vendorId) {
      errors.vendorId = 'Required';
    }
    if (!subject.trim()) {
      errors.subject = 'Required';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorBanner(FORM_ERROR_ABOVE_MESSAGE);
      return;
    }

    submittingRef.current = true;
    const woId = `wo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const res = addWorkOrder({
      id: woId,
      taskId: effectiveTask!.id,
      trainingReference: effectiveTask!.trainingReference,
      propertyId: effectiveTask!.propertyId,
      unitId: effectiveTask!.unitId,
      vendorId,
      assigneeId: assigneeId || effectiveTask!.assigneeId || null,
      subject: subject.trim(),
      workToBePerformed: workToBePerformed.trim() || undefined,
      vendorNotes: vendorNotes.trim() || undefined,
      entryAllowed,
      entryNotes: entryNotes.trim() || undefined,
      entryContactName: entryContactName.trim() || undefined,
      entryContactPhone: entryContactPhone.trim() || undefined,
      status,
      priority,
      createdDate: SCENARIO_TODAY_DATE,
      dueDate: dueDate.trim() ? formatUsDateFromIso(dueDate.trim()) : null,
      makeVendorPreferred,
      sendWorkOrderLinkToVendor,
      linkedWorkOrderIds: [],
    });

    if (!res.ok || !res.workOrder) {
      submittingRef.current = false;
      setErrorBanner(res.error ?? FORM_ERROR_ABOVE_MESSAGE);
      return;
    }

    navigate(`/maintenance/work-orders/${res.workOrder.id}`);
  };

  const heading = lockedParentTask
    ? `Add work order for ${lockedParentTask.subject}`
    : 'Add work order';

  return (
    <div className="p-6" data-testid="maintenance.workOrders.add.page">
      <PageHeader
        title={heading}
        breadcrumb={
          lockedParentTask
            ? [
                { label: 'Tasks', to: '/tasks/all' },
                { label: lockedParentTask.subject, to: `/tasks/${lockedParentTask.id}` },
                { label: 'Add work order' },
              ]
            : [
                { label: 'Work orders', to: '/maintenance/work-orders' },
                { label: 'Add work order' },
              ]
        }
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-w-[840px] rounded-[3px] border border-[#dce1e5] bg-white p-6"
      >
        {/* Task inheritance OR standalone 2-mode selector (Lesson 15) */}
        {lockedParentTask ? (
          <div
            data-testid="maintenance.workOrders.add.inheritedTaskBanner"
            className="mb-5 rounded-[3px] border border-[#cfe3d6] bg-[#f3fbf6] px-4 py-3 text-[12.5px] text-[#224f35]"
          >
            <div className="font-semibold">
              Linked to existing task: {lockedParentTask.subject}
            </div>
            <div className="mt-0.5 text-[12px] text-[#35694b]">
              Location: {effectivePropObj?.name ?? '—'}
              {effectiveUnitObj ? ` - ${effectiveUnitObj.label}` : ''} · Parent task status:{' '}
              <strong>{lockedParentTask.status}</strong> (preserved on save)
            </div>
          </div>
        ) : (
          <div className="mb-5 rounded-[3px] border border-[#dce1e5] bg-[#fafbfc] p-4">
            <div className="mb-3 flex flex-wrap gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-[#22292f]">
                <input
                  type="radio"
                  name="wo-entry-mode"
                  checked={entryMode === 'existing'}
                  onChange={() => {
                    setEntryMode('existing');
                    setErrorBanner(null);
                  }}
                  data-testid="maintenance.workOrders.add.modeExisting"
                />
                Add to existing task
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-[#22292f]">
                <input
                  type="radio"
                  name="wo-entry-mode"
                  checked={entryMode === 'create-new-preview'}
                  onChange={() => {
                    setEntryMode('create-new-preview');
                    setErrorBanner(null);
                  }}
                  data-testid="maintenance.workOrders.add.modeCreateNew"
                />
                Create new task{' '}
                <span className="rounded bg-[#eef3f7] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#4d6980]">
                  Preview only
                </span>
              </label>
            </div>

            {entryMode === 'existing' ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="wo-standalone-property"
                    className="mb-1 block text-[12px] font-semibold text-[#333d47]"
                  >
                    Property <span className="text-[#c0392b]">*</span>
                  </label>
                  <select
                    id="wo-standalone-property"
                    data-testid="maintenance.workOrders.add.property"
                    value={standalonePropertyId}
                    onChange={(e) => {
                      setStandalonePropertyId(e.target.value);
                      setSelectedExistingTaskId('');
                    }}
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
                  >
                    <option value="">Select property...</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="wo-existing-task"
                    className="mb-1 block text-[12px] font-semibold text-[#333d47]"
                  >
                    Existing open task <span className="text-[#c0392b]">*</span>
                  </label>
                  <select
                    id="wo-existing-task"
                    data-testid="maintenance.workOrders.add.existingTaskSelect"
                    value={selectedExistingTaskId}
                    disabled={
                      !standalonePropertyId || openTasksForSelectedProperty.length === 0
                    }
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedExistingTaskId(nextId);
                      const chosen = tasks.find((t) => t.id === nextId);
                      if (chosen && !subject.trim()) {
                        setSubject(chosen.subject);
                      }
                      setFieldErrors((prev) => ({ ...prev, taskId: '' }));
                    }}
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] disabled:bg-[#eef1f4] disabled:text-[#8a949e]"
                  >
                    <option value="">
                      {!standalonePropertyId
                        ? 'Select a property first...'
                        : openTasksForSelectedProperty.length === 0
                          ? 'No open tasks available'
                          : 'Select an open task...'}
                    </option>
                    {openTasksForSelectedProperty.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.subject}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Exact Buildium Lesson 15 blocker message */}
                {standalonePropertyId && openTasksForSelectedProperty.length === 0 && (
                  <div
                    className="sm:col-span-2"
                    data-testid="maintenance.workOrders.add.noOpenTasksBlocker"
                  >
                    <AlertBanner
                      variant="error"
                      message={NO_OPEN_TASKS_FOR_PROPERTY_ERROR}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div
                className="space-y-3"
                data-testid="maintenance.workOrders.add.createNewPreviewPanel"
              >
                <div className="rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-3 py-2 text-[12px] text-[#355269]">
                  <strong>Combined form preview (Sandbox preview boundary):</strong> In Lesson 15,
                  this combined mode was inspected for field layout only. The verified save path
                  creates the task first via{' '}
                  <Link
                    to="/tasks/add/contact-request"
                    className="font-semibold text-[#2974a6] hover:underline"
                  >
                    Tasks → Add task
                  </Link>{' '}
                  and then opens its <strong>Work orders</strong> tab.
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                      Task type
                    </label>
                    <select
                      value={previewNewTaskType}
                      onChange={(e) =>
                        setPreviewNewTaskType(e.target.value as 'Contact request' | 'To do')
                      }
                      className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                    >
                      <option value="Contact request">Contact request</option>
                      <option value="To do">To do</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                      Property
                    </label>
                    <select
                      value={standalonePropertyId}
                      onChange={(e) => {
                        setStandalonePropertyId(e.target.value);
                        setStandaloneUnitId('');
                      }}
                      className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
                    >
                      <option value="">Select property...</option>
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                      Unit or other location
                    </label>
                    <select
                      value={standaloneUnitId}
                      disabled={!standalonePropertyId}
                      onChange={(e) => setStandaloneUnitId(e.target.value)}
                      className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px] disabled:bg-[#f4f6f8]"
                    >
                      <option value="">Select unit...</option>
                      {standalonePropertyUnits.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Vendor (required) + inline Add new vendor */}
        <div className="mb-4">
          <div className="mb-1 flex items-center justify-between">
            <label
              htmlFor="wo-vendor"
              className="text-[12px] font-semibold text-[#333d47]"
            >
              Vendor (required) <span className="text-[#c0392b]">*</span>
            </label>
            <button
              type="button"
              data-testid="maintenance.workOrders.add.inlineAddVendorBtn"
              onClick={() => setShowAddVendorModal(true)}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2974a6] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              Add new
            </button>
          </div>

          <select
            id="wo-vendor"
            data-testid="maintenance.workOrders.add.vendor"
            value={vendorId}
            onChange={(e) => {
              setVendorId(e.target.value);
              setFieldErrors((prev) => ({ ...prev, vendorId: '' }));
            }}
            className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
          >
            <option value="">Select vendor...</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>

          {fieldErrors.vendorId && (
            <p className="mt-1 text-[12px] font-medium text-[#c0392b]">
              {fieldErrors.vendorId}
            </p>
          )}

          {/* Exact Buildium Lesson 15 missing-insurance warning */}
          {showMissingInsuranceWarning && selectedVendor && (
            <div
              data-testid="maintenance.workOrders.add.missingInsuranceWarning"
              className="mt-2.5 flex items-start gap-2 rounded-[3px] border border-[#f0d8a8] bg-[#fffaf0] px-3.5 py-2.5 text-[12px] text-[#7c5c1e]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#c98a1c]" />
              <div>
                <span>{MISSING_VENDOR_INSURANCE_WARNING}</span>{' '}
                <Link
                  to={`/maintenance/vendors/${selectedVendor.id}`}
                  className="font-semibold text-[#2974a6] hover:underline"
                >
                  Open vendor summary
                </Link>
              </div>
            </div>
          )}

          <label className="mt-2.5 inline-flex cursor-pointer items-center gap-2 text-[12px] text-[#45505a]">
            <input
              type="checkbox"
              checked={makeVendorPreferred}
              onChange={(e) => setMakeVendorPreferred(e.target.checked)}
              data-testid="maintenance.workOrders.add.makePreferred"
              className="h-3.5 w-3.5 rounded border-[#bfc7cf]"
            />
            Make this vendor preferred for the selected property
          </label>
        </div>

        {/* Subject & Work to be performed */}
        <div className="mt-4">
          <label
            htmlFor="wo-subject"
            className="mb-1 block text-[12px] font-semibold text-[#333d47]"
          >
            Subject <span className="text-[#c0392b]">*</span>
          </label>
          <input
            id="wo-subject"
            type="text"
            data-testid="maintenance.workOrders.add.subject"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setFieldErrors((prev) => ({ ...prev, subject: '' }));
            }}
            placeholder="e.g., [TRAINING] MAINT-015 | Adjust closet door strike plate"
            className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
          />
          {fieldErrors.subject && (
            <p className="mt-1 text-[12px] font-medium text-[#c0392b]">
              {fieldErrors.subject}
            </p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="wo-scope"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Work to be performed
            </label>
            <textarea
              id="wo-scope"
              rows={3}
              data-testid="maintenance.workOrders.add.workToBePerformed"
              value={workToBePerformed}
              onChange={(e) => setWorkToBePerformed(e.target.value)}
              placeholder="Describe the repair scope..."
              className="w-full rounded-[3px] border border-[#cfd5da] bg-white p-2.5 text-[12.5px]"
            />
          </div>
          <div>
            <label
              htmlFor="wo-vendor-notes"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Vendor notes
            </label>
            <textarea
              id="wo-vendor-notes"
              rows={3}
              data-testid="maintenance.workOrders.add.vendorNotes"
              value={vendorNotes}
              onChange={(e) => setVendorNotes(e.target.value)}
              placeholder="Optional notes for the vendor..."
              className="w-full rounded-[3px] border border-[#cfd5da] bg-white p-2.5 text-[12.5px]"
            />
          </div>
        </div>

        {/* Entry details & Entry contact */}
        <div className="mt-4 rounded-[3px] border border-[#e3e7eb] bg-[#fafbfc] p-4">
          <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-[#5c6873]">
            Entry details & Entry contact
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                Entry allowed
              </label>
              <select
                value={entryAllowed}
                onChange={(e) => setEntryAllowed(e.target.value as 'Yes' | 'No' | 'Unknown')}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
              >
                <option value="Unknown">Unknown</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                Entry contact name
              </label>
              <input
                type="text"
                value={entryContactName}
                onChange={(e) => setEntryContactName(e.target.value)}
                placeholder="Leave blank for training"
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                Entry contact phone
              </label>
              <input
                type="text"
                value={entryContactPhone}
                onChange={(e) => setEntryContactPhone(e.target.value)}
                placeholder="Leave blank for training"
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
              />
            </div>
          </div>
          <div className="mt-3">
            <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
              Entry notes
            </label>
            <input
              type="text"
              value={entryNotes}
              onChange={(e) => setEntryNotes(e.target.value)}
              placeholder="Optional access instructions..."
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            />
          </div>
        </div>

        {/* Status, Priority, Due date, Assigned staff */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">Status</label>
            <select
              data-testid="maintenance.workOrders.add.status"
              value={status}
              onChange={(e) => setStatus(e.target.value as WorkOrderStatus)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
            >
              <option value="New">New</option>
              <option value="In progress">In progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
              Priority
            </label>
            <select
              data-testid="maintenance.workOrders.add.priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
            >
              <option value="Low">Low</option>
              <option value="Normal">Normal</option>
              <option value="High">High</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
              Due date
            </label>
            <input
              type="text"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              placeholder="MM/DD/YYYY"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
              Assigned to
            </label>
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
            >
              <option value="">Unassigned</option>
              {eligibleStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Vendor notification safety checkbox (Lesson 15: unchecked by default) */}
        <div className="mt-5 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] p-3.5 text-[12px] text-[#355269]">
          <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#22292f]">
            <input
              type="checkbox"
              checked={sendWorkOrderLinkToVendor}
              onChange={(e) => setSendWorkOrderLinkToVendor(e.target.checked)}
              data-testid="maintenance.workOrders.add.sendVendorLink"
              className="h-4 w-4 rounded border-[#bfc7cf]"
            />
            Send work order link to vendor
          </label>
          <div className="mt-1 flex items-start gap-1.5 text-[11.5px] text-[#4d6980]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Unchecked by default per Lesson 15. Offline sandbox safeguard: saving a work order
              never sends external emails, never creates a bill or payment, and never creates a
              calendar event.
            </span>
          </div>
        </div>

        {errorBanner && (
          <div className="mt-4" data-testid="maintenance.workOrders.add.errorBanner">
            <AlertBanner variant="error" message={errorBanner} />
          </div>
        )}

        <div className="mt-6 flex items-center gap-3 border-t border-[#e5e9ec] pt-4">
          <Button
            type="submit"
            variant="primary"
            data-testid="maintenance.workOrders.add.submit"
          >
            Save work order
          </Button>
          <Button
            type="button"
            variant="ghost"
            data-testid="maintenance.workOrders.add.cancel"
            onClick={() => navigate(-1)}
          >
            Cancel
          </Button>
        </div>
      </form>

      {/* Inline Add New Vendor Modal */}
      {showAddVendorModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          data-testid="maintenance.workOrders.add.vendorModal"
        >
          <form
            onSubmit={handleSaveInlineVendor}
            className="w-full max-w-[480px] rounded-[4px] bg-white p-5 shadow-xl"
          >
            <h2 className="text-[15px] font-bold text-[#22292f]">Add vendor</h2>
            <p className="mt-1 text-[12px] text-[#5c6873]">
              Saves to the shared Vendors directory (available in Work Orders and Accounting Bills).
            </p>

            <div className="mt-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-[#22292f]">
                <input
                  type="checkbox"
                  checked={newVendorIsCompany}
                  onChange={(e) => setNewVendorIsCompany(e.target.checked)}
                  data-testid="maintenance.workOrders.vendorModal.isCompany"
                  className="h-4 w-4 rounded"
                />
                Company
              </label>
            </div>

            {newVendorIsCompany ? (
              <div className="mt-3">
                <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                  Company name <span className="text-[#c0392b]">*</span>
                </label>
                <input
                  type="text"
                  data-testid="maintenance.workOrders.vendorModal.companyName"
                  value={newVendorCompanyName}
                  onChange={(e) => {
                    setNewVendorCompanyName(e.target.value);
                    setNewVendorError(null);
                  }}
                  placeholder="e.g., Juniper Test Repairs [TRAINING]"
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px]"
                />
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                    First name *
                  </label>
                  <input
                    type="text"
                    value={newVendorFirstName}
                    onChange={(e) => setNewVendorFirstName(e.target.value)}
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                    Last name *
                  </label>
                  <input
                    type="text"
                    value={newVendorLastName}
                    onChange={(e) => setNewVendorLastName(e.target.value)}
                    className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px]"
                  />
                </div>
              </div>
            )}

            <div className="mt-3">
              <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                Category
              </label>
              <select
                value={newVendorCategory}
                onChange={(e) => setNewVendorCategory(e.target.value)}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2 text-[12.5px]"
              >
                {VENDOR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                  Primary email (optional)
                </label>
                <input
                  type="email"
                  value={newVendorEmail}
                  onChange={(e) => setNewVendorEmail(e.target.value)}
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#333d47]">
                  Primary phone (optional)
                </label>
                <input
                  type="text"
                  value={newVendorPhone}
                  onChange={(e) => setNewVendorPhone(e.target.value)}
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] px-2.5 text-[12.5px]"
                />
              </div>
            </div>

            {newVendorError && (
              <p className="mt-2 text-[12px] font-medium text-[#c0392b]">{newVendorError}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                data-testid="maintenance.workOrders.vendorModal.cancel"
                onClick={() => setShowAddVendorModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                data-testid="maintenance.workOrders.vendorModal.save"
              >
                Create vendor
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
