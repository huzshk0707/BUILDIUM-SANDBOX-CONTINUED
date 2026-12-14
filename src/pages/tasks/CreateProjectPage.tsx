import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Search } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { AlertBanner } from '../../components/primitives/AlertBanner';
import { useAppStore } from '../../store/useAppStore';
import {
  FORM_ERROR_ABOVE_MESSAGE,
  formatUsDateFromIso,
  isOpenTaskStatus,
  SCENARIO_TODAY_DATE,
} from '../../utils/tasksMaintenance';
import {
  getEligibleStaffMembers,
  isProjectTaskScopeCompatible,
} from '../../utils/operationalValidation';

export const CreateProjectPage: React.FC = () => {
  const navigate = useNavigate();
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const staffMembers = useAppStore((s) => s.staffMembers);
  const tasks = useAppStore((s) => s.tasks);
  const addProject = useAppStore((s) => s.addProject);

  const eligibleStaff = useMemo(
    () => getEligibleStaffMembers(staffMembers),
    [staffMembers]
  );

  const defaultStaff = useMemo(
    () => eligibleStaff.find((s) => s.isCurrentUser) ?? eligibleStaff[0] ?? null,
    [eligibleStaff]
  );

  const [category, setCategory] = useState('Uncategorized');
  const [propertyId, setPropertyId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [name, setName] = useState('');
  const [leadStaffId, setLeadStaffId] = useState(defaultStaff?.id ?? '');
  const [budget, setBudget] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [taskSearch, setTaskSearch] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const submittingRef = useRef(false);

  const propertyUnits = useMemo(
    () => units.filter((u) => u.propertyId === propertyId),
    [units, propertyId]
  );

  const eligibleOpenTasks = useMemo(() => {
    if (!propertyId) return [];
    const candidateScope = { propertyId, unitId: unitId || null };
    return tasks.filter((t) => {
      if (!isOpenTaskStatus(t.status)) return false;
      if (!isProjectTaskScopeCompatible(candidateScope, t)) return false;
      if (taskSearch.trim()) {
        const q = taskSearch.trim().toLowerCase();
        const hay = `${t.subject} ${t.trainingReference ?? ''} ${t.taskType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, propertyId, unitId, taskSearch]);

  const toggleTask = (taskId: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const errors: Record<string, string> = {};
    if (!propertyId) errors.propertyId = 'Required';
    if (!name.trim()) errors.name = 'Required';

    const parsedBudget = budget.trim() ? Number(budget.trim()) : null;
    if (budget.trim() && (!Number.isFinite(parsedBudget) || (parsedBudget ?? 0) < 0)) {
      errors.budget = 'Enter a valid non-negative budget amount or leave blank.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorBanner(FORM_ERROR_ABOVE_MESSAGE);
      return;
    }

    submittingRef.current = true;
    const projectId = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const result = addProject(
      {
        id: projectId,
        name: name.trim(),
        category,
        propertyId,
        unitId: unitId || null,
        status: 'In progress',
        leadStaffId: leadStaffId || null,
        createdDate: SCENARIO_TODAY_DATE,
        dueDate: dueDate.trim() ? formatUsDateFromIso(dueDate.trim()) : null,
        budget: parsedBudget,
        description: description.trim() || undefined,
      },
      selectedTaskIds
    );

    if (!result.ok || !result.project) {
      submittingRef.current = false;
      setErrorBanner(result.error ?? FORM_ERROR_ABOVE_MESSAGE);
      return;
    }

    navigate(`/tasks/all-projects/${result.project.id}`);
  };

  return (
    <div className="p-6" data-testid="tasks.projects.create.page">
      <PageHeader
        title="Create project"
        breadcrumb={[
          { label: 'All projects', to: '/tasks/all-projects' },
          { label: 'Create project' },
        ]}
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-w-[820px] rounded-[3px] border border-[#dce1e5] bg-white p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="proj-category"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Project type
            </label>
            <select
              id="proj-category"
              data-testid="tasks.projects.create.category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              <option value="Uncategorized">Uncategorized</option>
              <option value="Unit Turn">Unit Turn</option>
              <option value="Renovation">Renovation</option>
              <option value="Preventive Maintenance">Preventive Maintenance</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="proj-lead"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Project lead
            </label>
            <select
              id="proj-lead"
              data-testid="tasks.projects.create.lead"
              value={leadStaffId}
              onChange={(e) => setLeadStaffId(e.target.value)}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            >
              <option value="">Unassigned</option>
              {eligibleStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="proj-property"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Property <span className="text-[#c0392b]">*</span>
            </label>
            <select
              id="proj-property"
              data-testid="tasks.projects.create.property"
              value={propertyId}
              onChange={(e) => {
                setPropertyId(e.target.value);
                setUnitId('');
                setSelectedTaskIds([]);
                setFieldErrors((prev) => ({ ...prev, propertyId: '' }));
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
            {fieldErrors.propertyId && (
              <p className="mt-1 text-[12px] font-medium text-[#c0392b]">
                {fieldErrors.propertyId}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="proj-unit"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Unit
            </label>
            <select
              id="proj-unit"
              data-testid="tasks.projects.create.unit"
              value={unitId}
              disabled={!propertyId}
              onChange={(e) => {
                setUnitId(e.target.value);
                setSelectedTaskIds([]);
              }}
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] disabled:bg-[#f4f6f8]"
            >
              <option value="">All units / Property level</option>
              {propertyUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <label
            htmlFor="proj-name"
            className="mb-1 block text-[12px] font-semibold text-[#333d47]"
          >
            Project name <span className="text-[#c0392b]">*</span>
          </label>
          <input
            id="proj-name"
            type="text"
            data-testid="tasks.projects.create.name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setFieldErrors((prev) => ({ ...prev, name: '' }));
            }}
            placeholder="e.g., Juniper Supply Check [TRAINING]"
            className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px] focus:border-[#2974a6] focus:outline-none"
          />
          {fieldErrors.name && (
            <p className="mt-1 text-[12px] font-medium text-[#c0392b]">{fieldErrors.name}</p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="proj-budget"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Budget (optional)
            </label>
            <input
              id="proj-budget"
              type="text"
              data-testid="tasks.projects.create.budget"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="Leave blank if unset"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            />
            {fieldErrors.budget && (
              <p className="mt-1 text-[12px] font-medium text-[#c0392b]">{fieldErrors.budget}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="proj-due-date"
              className="mb-1 block text-[12px] font-semibold text-[#333d47]"
            >
              Due date (optional)
            </label>
            <input
              id="proj-due-date"
              type="text"
              data-testid="tasks.projects.create.dueDate"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              placeholder="MM/DD/YYYY (leave blank if unset)"
              className="h-[34px] w-full rounded-[3px] border border-[#cfd5da] bg-white px-2.5 text-[12.5px]"
            />
          </div>
        </div>

        <div className="mt-4">
          <label
            htmlFor="proj-desc"
            className="mb-1 block text-[12px] font-semibold text-[#333d47]"
          >
            Description (optional)
          </label>
          <textarea
            id="proj-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-[3px] border border-[#cfd5da] bg-white p-2.5 text-[12.5px]"
          />
        </div>

        {/* Add open tasks picker (Lesson 16) */}
        <div className="mt-5 rounded-[3px] border border-[#dce1e5] bg-[#fafbfc] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[13px] font-bold text-[#22292f]">Add open tasks</h2>
              <p className="text-[11.5px] text-[#6d7a87]">
                Search and select existing open tasks for the chosen property/unit to link without
                creating duplicate tasks.
              </p>
            </div>
            <span className="text-[12px] font-semibold text-[#2974a6]">
              {selectedTaskIds.length} selected
            </span>
          </div>

          {!propertyId ? (
            <div className="mt-3 text-[12px] text-[#6d7a87]">
              Select a property above to browse eligible open tasks.
            </div>
          ) : (
            <div className="mt-3">
              <div className="relative mb-2.5">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a949e]" />
                <input
                  type="text"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Search open tasks (e.g., TASK-016)..."
                  data-testid="tasks.projects.create.taskSearch"
                  className="h-[32px] w-full rounded-[3px] border border-[#cfd5da] bg-white pl-8 pr-3 text-[12.5px]"
                />
              </div>

              {eligibleOpenTasks.length === 0 ? (
                <div className="rounded-[3px] border border-[#e3e7eb] bg-white px-3 py-2.5 text-[12px] text-[#6d7a87]">
                  No open tasks found for this property/unit selection.
                </div>
              ) : (
                <ul className="max-h-[220px] divide-y divide-[#eceff2] overflow-y-auto rounded-[3px] border border-[#dce1e5] bg-white">
                  {eligibleOpenTasks.map((t) => {
                    const checked = selectedTaskIds.includes(t.id);
                    return (
                      <li key={t.id}>
                        <label className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 hover:bg-[#f4f8fb]">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTask(t.id)}
                              data-testid={`tasks.projects.create.taskOption.${t.id}`}
                              className="h-3.5 w-3.5 rounded border-[#bfc7cf] text-[#21a653]"
                            />
                            <div>
                              <div className="text-[12.5px] font-medium text-[#22292f]">
                                {t.subject}
                              </div>
                              <div className="text-[11px] text-[#6d7a87]">
                                {t.taskType} · {t.status}
                                {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                              </div>
                            </div>
                          </div>
                          {checked && <Check className="h-4 w-4 text-[#21a653]" />}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {errorBanner && (
          <div className="mt-4">
            <AlertBanner variant="error" message={errorBanner} />
          </div>
        )}

        <div className="mt-6 flex items-center gap-3 border-t border-[#e5e9ec] pt-4">
          <Button type="submit" variant="primary" data-testid="tasks.projects.create.submit">
            Create project
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate('/tasks/all-projects')}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
};
