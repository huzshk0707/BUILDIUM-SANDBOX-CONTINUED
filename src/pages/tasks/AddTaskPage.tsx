import React, { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Calendar, Info } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { AlertBanner } from '../../components/primitives/AlertBanner';
import { useAppStore } from '../../store/useAppStore';
import type { TaskPriority, TaskStatus, TaskType } from '../../types/domain';
import {
  FORM_ERROR_ABOVE_MESSAGE,
  formatUsDateFromIso,
  getEligibleResidentsForUnit,
  isOpenTaskStatus,
  SCENARIO_TODAY_DATE,
  STAFF_TASK_NOTIFICATION_DISCLOSURE,
  TASK_CATEGORIES,
  TASK_SUBCATEGORIES,
} from '../../utils/tasksMaintenance';
import {
  getEligibleStaffMembers,
  isProjectTaskScopeCompatible,
} from '../../utils/operationalValidation';

export interface AddTaskPageProps {
  taskType: TaskType;
}

export const AddTaskPage: React.FC<AddTaskPageProps> = ({ taskType }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialPropertyId = searchParams.get('propertyId') ?? '';
  const initialUnitId = searchParams.get('unitId') ?? '';

  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const leases = useAppStore((s) => s.leases);
  const tenants = useAppStore((s) => s.tenants);
  const rentalOwners = useAppStore((s) => s.rentalOwners);
  const staffMembers = useAppStore((s) => s.staffMembers);
  const projects = useAppStore((s) => s.projects);
  const addTask = useAppStore((s) => s.addTask);
  const linkTaskToProject = useAppStore((s) => s.linkTaskToProject);

  const eligibleStaff = useMemo(
    () => getEligibleStaffMembers(staffMembers),
    [staffMembers]
  );

  const defaultStaff = useMemo(
    () => eligibleStaff.find((s) => s.isCurrentUser) ?? eligibleStaff[0] ?? null,
    [eligibleStaff]
  );

  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [propertyId, setPropertyId] = useState(initialPropertyId);
  const [unitId, setUnitId] = useState(initialUnitId);
  const [category, setCategory] = useState<string>(
    taskType === 'Contact request' || taskType === 'Resident request'
      ? 'Maintenance Request'
      : 'Uncategorized'
  );
  const [subcategory, setSubcategory] = useState<string>('General');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [status, setStatus] = useState<TaskStatus>('New');
  // Contact request starts with assignee unselected so changing property or skipping assignment
  // faithfully demonstrates Lesson 15's "Assigned to -> Required" validation.
  const [assigneeId, setAssigneeId] = useState<string>(
    taskType === 'To do' ? (defaultStaff?.id ?? '') : ''
  );
  const [dueDate, setDueDate] = useState<string>('');

  // Requester state by taskType
  const [residentSearch, setResidentSearch] = useState('');
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [selectedOwnerId, setSelectedOwnerId] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  // Project picker (To do form — Lesson 16)
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [showScheduleEventPreviewModal, setShowScheduleEventPreviewModal] = useState(false);

  // Validation errors
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formErrorBanner, setFormErrorBanner] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const propertyUnits = useMemo(
    () => units.filter((u) => u.propertyId === propertyId),
    [units, propertyId]
  );

  const selectedProperty = useMemo(
    () => properties.find((p) => p.id === propertyId) ?? null,
    [properties, propertyId]
  );

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === unitId) ?? null,
    [units, unitId]
  );

  const eligibleResidents = useMemo(
    () => getEligibleResidentsForUnit(propertyId, unitId, leases, tenants),
    [propertyId, unitId, leases, tenants]
  );

  const filteredResidents = useMemo(() => {
    if (!residentSearch.trim()) return eligibleResidents;
    const q = residentSearch.trim().toLowerCase();
    return eligibleResidents.filter((t) => t.name.toLowerCase().includes(q));
  }, [eligibleResidents, residentSearch]);

  const matchingOwners = useMemo(() => {
    if (!propertyId) return rentalOwners;
    const propOwners = rentalOwners.filter((o) => o.propertyIds.includes(propertyId));
    return propOwners.length > 0 ? propOwners : rentalOwners;
  }, [rentalOwners, propertyId]);

  const matchingOpenProjects = useMemo(() => {
    if (!propertyId || !isOpenTaskStatus(status)) return [];
    return projects.filter((p) => {
      if (p.status === 'Completed') return false;
      return isProjectTaskScopeCompatible(p, { propertyId, unitId: unitId || null });
    });
  }, [projects, propertyId, unitId, status]);

  const subcategories = TASK_SUBCATEGORIES[category] ?? ['General'];

  const handlePropertyChange = (nextPropertyId: string) => {
    setPropertyId(nextPropertyId);
    setUnitId('');
    setSelectedResidentId('');
    setSelectedOwnerId('');
    setSelectedProjectId('');
    // Preserve Lesson 15 behavior: changing property/location on Contact request can clear assignee
    if (taskType === 'Contact request') {
      setAssigneeId('');
    }
  };

  const handleUnitChange = (nextUnitId: string) => {
    setUnitId(nextUnitId);
    setSelectedResidentId('');
    setSelectedProjectId('');
  };

  const pageHeading =
    taskType === 'To do'
      ? 'Add to do'
      : taskType === 'Resident request'
        ? 'Add resident request'
        : taskType === 'Rental owner request'
          ? 'Add rental owner request'
          : 'Add contact request';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const errors: Record<string, string> = {};
    if (!subject.trim()) {
      errors.subject = 'Required';
    }
    if (taskType === 'Resident request' && !selectedResidentId) {
      errors.requestedBy = 'Required';
    }
    if (taskType === 'Rental owner request' && !selectedOwnerId) {
      errors.requestedBy = 'Required';
    }
    if (taskType === 'Contact request') {
      if (!contactName.trim()) {
        errors.contactName = 'Required';
      }
      if (!assigneeId) {
        errors.assigneeId = 'Required';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormErrorBanner(FORM_ERROR_ABOVE_MESSAGE);
      return;
    }

    submittingRef.current = true;
    const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const trainingRefMatch = /\b(MAINT-\d+|TASK-\d+)\b/i.exec(subject);

    let requesterType: 'resident' | 'owner' | 'contact' | 'staff' = 'staff';
    let requesterId: string | null = null;
    let requesterName: string | undefined;

    if (taskType === 'Resident request') {
      requesterType = 'resident';
      requesterId = selectedResidentId;
      requesterName = tenants.find((t) => t.id === selectedResidentId)?.name;
    } else if (taskType === 'Rental owner request') {
      requesterType = 'owner';
      requesterId = selectedOwnerId;
      requesterName = rentalOwners.find((o) => o.id === selectedOwnerId)?.name;
    } else if (taskType === 'Contact request') {
      requesterType = 'contact';
      requesterName = contactName.trim();
    }

    // CRITICAL Buildium rule (Lesson 15):
    // Contact requests saved by staff with an assignee do NOT appear in Incoming requests;
    // they appear in All tasks. Unassigned resident/owner requests enter Incoming requests.
    const inIncomingQueue =
      (taskType === 'Resident request' || taskType === 'Rental owner request') && !assigneeId;

    if (selectedProjectId) {
      const targetProject = projects.find((p) => p.id === selectedProjectId);
      if (
        !targetProject ||
        targetProject.status === 'Completed' ||
        !isOpenTaskStatus(status) ||
        !isProjectTaskScopeCompatible(targetProject, {
          propertyId: propertyId || null,
          unitId: unitId || null,
        })
      ) {
        submittingRef.current = false;
        setFormErrorBanner('Selected project is not compatible with this task’s scope or status.');
        return;
      }
    }

    const result = addTask({
      id: taskId,
      trainingReference: trainingRefMatch ? trainingRefMatch[1].toUpperCase() : undefined,
      subject: subject.trim(),
      description: description.trim() || undefined,
      taskType,
      status,
      priority,
      category,
      subcategory,
      propertyId: propertyId || null,
      unitId: unitId || null,
      assigneeId: assigneeId || null,
      inIncomingQueue,
      requesterType,
      requesterId,
      requesterName,
      requesterEmail: contactEmail.trim() || undefined,
      requesterPhone: contactPhone.trim() || undefined,
      createdDate: SCENARIO_TODAY_DATE,
      dueDate: dueDate.trim() ? formatUsDateFromIso(dueDate.trim()) : null,
      lastUpdatedDate: SCENARIO_TODAY_DATE,
      staffNotificationDisclosed: taskType === 'Contact request',
      comments: [],
    });

    if (!result.ok || !result.task) {
      submittingRef.current = false;
      setFormErrorBanner(result.error ?? FORM_ERROR_ABOVE_MESSAGE);
      return;
    }

    if (selectedProjectId) {
      const linkRes = linkTaskToProject(result.task.id, selectedProjectId);
      if (!linkRes.ok) {
        submittingRef.current = false;
        setFormErrorBanner(linkRes.error ?? 'Could not link task to selected project.');
        return;
      }
    }

    navigate(`/tasks/${result.task.id}`);
  };

  return (
    <div className="p-6" data-testid={`tasks.add.${taskType.toLowerCase().replace(/\s+/g, '-')}.page`}>
      <PageHeader
        title={pageHeading}
        breadcrumb={[
          { label: 'Tasks', to: '/tasks/all' },
          { label: pageHeading },
        ]}
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-w-[820px] rounded-[3px] border border-[#dce1e5] bg-white p-6"
      >
        {/* Property & Unit location */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="task-property"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Property
            </label>
            <select
              id="task-property"
              data-testid="tasks.add.property"
              value={propertyId}
              onChange={(e) => handlePropertyChange(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
            >
              <option value="">Select a property...</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-unit"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Unit or other location
            </label>
            <select
              id="task-unit"
              data-testid="tasks.add.unit"
              value={unitId}
              onChange={(e) => handleUnitChange(e.target.value)}
              disabled={!propertyId}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f] disabled:bg-[#f4f6f8] disabled:text-[#8a949e] focus:border-[#2974a6] focus:outline-none"
            >
              <option value="">Property level / no unit</option>
              {propertyUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Resident request: Requested by (Required) with vacant-unit blocker */}
        {taskType === 'Resident request' && (
          <div className="mt-4 rounded-[3px] border border-[#e3e7eb] bg-[#fafbfc] p-4">
            <label
              htmlFor="task-resident-search"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Requested by <span className="text-[#c0392b]">*</span>
            </label>
            <input
              id="task-resident-search"
              type="text"
              value={residentSearch}
              onChange={(e) => setResidentSearch(e.target.value)}
              placeholder="Search residents for the selected property or unit..."
              data-testid="tasks.add.residentSearch"
              className="mb-2 h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
            />
            {filteredResidents.length === 0 ? (
              <div
                data-testid="tasks.add.noEligibleResident"
                className="rounded-[3px] border border-[#e5d2a8] bg-[#fffaf0] px-3 py-2 text-[12px] text-[#7c5c1e]"
              >
                {propertyId
                  ? 'No eligible residents found for the selected property/unit. A resident request requires an active or future resident on the lease.'
                  : 'Select a property and unit to look up eligible residents.'}
              </div>
            ) : (
              <select
                aria-label="Requested by resident"
                data-testid="tasks.add.residentSelect"
                value={selectedResidentId}
                onChange={(e) => {
                  setSelectedResidentId(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, requestedBy: '' }));
                }}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f]"
              >
                <option value="">Select resident...</option>
                {filteredResidents.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            )}
            {fieldErrors.requestedBy && (
              <p
                data-testid="tasks.add.error.requestedBy"
                className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-[#c0392b]"
              >
                <AlertCircle className="h-3.5 w-3.5" />
                {fieldErrors.requestedBy}
              </p>
            )}
          </div>
        )}

        {/* Rental owner request: Requested by */}
        {taskType === 'Rental owner request' && (
          <div className="mt-4">
            <label
              htmlFor="task-owner-select"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Requested by (Rental owner) <span className="text-[#c0392b]">*</span>
            </label>
            <select
              id="task-owner-select"
              data-testid="tasks.add.ownerSelect"
              value={selectedOwnerId}
              onChange={(e) => {
                setSelectedOwnerId(e.target.value);
                setFieldErrors((prev) => ({ ...prev, requestedBy: '' }));
              }}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f]"
            >
              <option value="">Select rental owner...</option>
              {matchingOwners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            {fieldErrors.requestedBy && (
              <p className="mt-1 text-[12px] font-medium text-[#c0392b]">
                {fieldErrors.requestedBy}
              </p>
            )}
          </div>
        )}

        {/* Contact request fields (Lesson 15) */}
        {taskType === 'Contact request' && (
          <div className="mt-4 rounded-[3px] border border-[#e3e7eb] bg-[#fafbfc] p-4">
            <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-[#5c6873]">
              Contact information
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="task-contact-name"
                  className="mb-1 block text-[12px] font-semibold text-[#333d47]"
                >
                  Requested by <span className="text-[#c0392b]">*</span>
                </label>
                <input
                  id="task-contact-name"
                  type="text"
                  data-testid="tasks.add.contactName"
                  value={contactName}
                  onChange={(e) => {
                    setContactName(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, contactName: '' }));
                  }}
                  placeholder="e.g., Training Reporter"
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
                {fieldErrors.contactName && (
                  <p className="mt-1 text-[12px] font-medium text-[#c0392b]">
                    {fieldErrors.contactName}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="task-contact-email"
                  className="mb-1 block text-[12px] font-semibold text-[#333d47]"
                >
                  Email (optional)
                </label>
                <input
                  id="task-contact-email"
                  type="email"
                  data-testid="tasks.add.contactEmail"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Leave blank for training"
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="task-contact-phone"
                  className="mb-1 block text-[12px] font-semibold text-[#333d47]"
                >
                  Phone (optional)
                </label>
                <input
                  id="task-contact-phone"
                  type="text"
                  data-testid="tasks.add.contactPhone"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Leave blank for training"
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Subject & Description */}
        <div className="mt-4">
          <label
            htmlFor="task-subject"
            className="mb-1 block text-[12px] font-semibold text-[#333d47]"
          >
            Subject <span className="text-[#c0392b]">*</span>
          </label>
          <input
            id="task-subject"
            type="text"
            data-testid="tasks.add.subject"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setFieldErrors((prev) => ({ ...prev, subject: '' }));
            }}
            placeholder={
              taskType === 'Contact request'
                ? '[TRAINING] MAINT-015 | Juniper Unit 2 closet door will not latch'
                : taskType === 'To do'
                  ? '[TRAINING] TASK-016 | Juniper Unit 2 supply checklist'
                  : 'Enter task subject...'
            }
            className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
          />
          {fieldErrors.subject && (
            <p
              data-testid="tasks.add.error.subject"
              className="mt-1 text-[12px] font-medium text-[#c0392b]"
            >
              {fieldErrors.subject}
            </p>
          )}
        </div>

        <div className="mt-4">
          <label
            htmlFor="task-description"
            className="mb-1 block text-[12px] font-semibold text-[#333d47]"
          >
            Description
          </label>
          <textarea
            id="task-description"
            rows={3}
            data-testid="tasks.add.description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue, checklist, or instructions..."
            className="w-full rounded-[3px] border border-[#cfd5da] bg-white p-2.5 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
          />
        </div>

        {/* Category, Subcategory, Status, Priority */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="task-category"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Category
            </label>
            <select
              id="task-category"
              data-testid="tasks.add.category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setSubcategory((TASK_SUBCATEGORIES[e.target.value] ?? ['General'])[0]);
              }}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f]"
            >
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-subcategory"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Subcategory
            </label>
            <select
              id="task-subcategory"
              data-testid="tasks.add.subcategory"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f]"
            >
              {subcategories.map((sc) => (
                <option key={sc} value={sc}>
                  {sc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-assignee"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Assigned to{' '}
              {taskType === 'Contact request' && <span className="text-[#c0392b]">*</span>}
            </label>
            <select
              id="task-assignee"
              data-testid="tasks.add.assignee"
              value={assigneeId}
              onChange={(e) => {
                setAssigneeId(e.target.value);
                setFieldErrors((prev) => {
                  const next = { ...prev, assigneeId: '' };
                  if (Object.values(next).every((v) => !v)) {
                    setFormErrorBanner(null);
                  }
                  return next;
                });
              }}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f]"
            >
              <option value="">Unassigned</option>
              {eligibleStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {fieldErrors.assigneeId && (
              <p
                data-testid="tasks.add.error.assigneeId"
                className="mt-1 flex items-center gap-1 text-[12px] font-medium text-[#c0392b]"
              >
                <AlertCircle className="h-3.5 w-3.5" />
                {fieldErrors.assigneeId}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="task-status"
                className="mb-1 block text-[12px] font-semibold text-[#333d47]"
              >
                Status
              </label>
              <select
                id="task-status"
                data-testid="tasks.add.status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f]"
              >
                <option value="New">New</option>
                <option value="In progress">In progress</option>
                <option value="Deferred">Deferred</option>
                <option value="Completed">Completed</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="mb-1 block text-[12px] font-semibold text-[#333d47]"
              >
                Priority
              </label>
              <select
                id="task-priority"
                data-testid="tasks.add.priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f]"
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="task-due-date"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Due date
            </label>
            <input
              id="task-due-date"
              type="text"
              data-testid="tasks.add.dueDate"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              placeholder="MM/DD/YYYY (e.g., 12/15/2026)"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f] focus:border-[#2974a6] focus:outline-none"
            />
          </div>

          {/* Project picker on To do form (Lesson 16) */}
          {taskType === 'To do' && (
            <div>
              <label
                htmlFor="task-project"
                className="mb-1 block text-[12px] font-semibold text-[#333d47]"
              >
                Project — Add to project
              </label>
              {!propertyId ? (
                <div className="rounded-[3px] border border-[#e3e7eb] bg-[#f8f9fa] px-2.5 py-2 text-[12px] text-[#6d7a87]">
                  Select a property to view open projects.
                </div>
              ) : matchingOpenProjects.length === 0 ? (
                <div
                  data-testid="tasks.add.noOpenProjects"
                  className="rounded-[3px] border border-[#e3e7eb] bg-[#f8f9fa] px-2.5 py-2 text-[12px] text-[#5c6873]"
                >
                  No open projects found for {selectedProperty?.name}
                  {selectedUnit ? ` - ${selectedUnit.label}` : ''}.
                </div>
              ) : (
                <select
                  id="task-project"
                  data-testid="tasks.add.project"
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] text-[#22292f]"
                >
                  <option value="">None</option>
                  {matchingOpenProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {/* Staff notification disclosure (Lesson 15) */}
        <div
          data-testid="tasks.add.staffNotificationDisclosure"
          className="mt-5 flex items-start gap-2.5 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-3.5 py-2.5 text-[12px] text-[#355269]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
          <div>
            <div className="font-semibold">Staff notifications</div>
            <div>{STAFF_TASK_NOTIFICATION_DISCLOSURE}</div>
            <div className="mt-0.5 text-[11px] text-[#5a7387]">
              Offline training sandbox: no outbound email or resident notification is transmitted.
            </div>
          </div>
        </div>

        {/* Bottom validation banner matching Buildium screenshot 06-resident-blocker.png */}
        {formErrorBanner && (
          <div className="mt-4" data-testid="tasks.add.formErrorBanner">
            <AlertBanner variant="error" message={formErrorBanner} />
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#e5e9ec] pt-4">
          <Button type="submit" variant="primary" data-testid="tasks.add.submit">
            Create task
          </Button>
          {taskType === 'To do' && (
            <Button
              type="button"
              variant="secondary"
              data-testid="tasks.add.scheduleEventPreview"
              onClick={() => setShowScheduleEventPreviewModal(true)}
            >
              <Calendar className="mr-1.5 h-3.5 w-3.5" />
              Create task and schedule event
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            data-testid="tasks.add.cancel"
            onClick={() => navigate(-1)}
          >
            Cancel
          </Button>
        </div>
      </form>

      {/* Unverified creation variant modal (Lesson 16 boundary) */}
      {showScheduleEventPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          data-testid="tasks.add.scheduleEventModal"
        >
          <div className="w-full max-w-[460px] rounded-[4px] bg-white p-5 shadow-xl">
            <h2 className="text-[15px] font-bold text-[#22292f]">
              Create task and schedule event (Unverified preview)
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#45505a]">
              In the verified Buildium trial walkthrough (Lesson 16), this secondary button was
              observed on the Add to do form but was not executed. Its downstream event behavior
              remains unverified. Use <strong>Create task</strong> to save an internal task without
              posting to the resident-facing Community calendar.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowScheduleEventPreviewModal(false)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
