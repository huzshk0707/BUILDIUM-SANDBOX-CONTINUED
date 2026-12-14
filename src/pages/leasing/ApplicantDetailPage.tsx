import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { Tabs } from '../../components/primitives/Tabs';
import { Button } from '../../components/primitives/Button';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { PlaceholderPage } from '../PlaceholderPage';
import { useAppStore } from '../../store/useAppStore';
import type { ApplicantDecisionStatus } from '../../types/domain';

export const ApplicantDetailPage: React.FC = () => {
  const { applicantId = '' } = useParams<{ applicantId: string }>();
  const navigate = useNavigate();

  const applicants = useAppStore((s) => s.applicants);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const updateApplicant = useAppStore((s) => s.updateApplicant);

  const applicant = useMemo(
    () => applicants.find((a) => a.id === applicantId),
    [applicants, applicantId]
  );
  const property = useMemo(
    () => properties.find((p) => p.id === applicant?.propertyId),
    [properties, applicant]
  );
  const unit = useMemo(
    () => units.find((u) => u.id === applicant?.unitId),
    [units, applicant]
  );

  const [activeTab, setActiveTab] = useState<
    'summary' | 'application' | 'screening' | 'communications' | 'notes'
  >('summary');
  const [manualAckModalOpen, setManualAckModalOpen] = useState(false);

  if (!applicant) {
    return <PlaceholderPage title="Applicant not found" />;
  }

  const initials = applicant.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div data-testid={`leasing.applicant-detail.page.${applicant.id}`} className="space-y-4">
      <button
        type="button"
        onClick={() => navigate('/leasing/applicants')}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#2974a6] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Applicants</span>
      </button>

      {/* Header matching 13-applicant-saved.png */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-[50px] w-[50px] items-center justify-center rounded-full border-2 border-[#e8833a] bg-[#fff7f0] text-[16px] font-semibold text-[#c05d19]">
            {initials || 'AP'}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1
                data-testid="leasing.applicant-detail.title"
                className="text-[23px] font-normal text-[#22292f]"
              >
                {applicant.name}
              </h1>
              <StatusBadge
                variant={
                  applicant.decisionStatus === 'Approved'
                    ? 'success'
                    : applicant.decisionStatus === 'Rejected'
                      ? 'danger'
                      : 'neutral'
                }
                testId="leasing.applicant-detail.status-badge"
              >
                {applicant.decisionStatus}
              </StatusBadge>
            </div>
            <div className="mt-0.5 text-[12.5px] text-[#5c6873]">
              Applicant | {property?.name ?? applicant.propertyId} - Unit{' '}
              {unit?.label ?? applicant.unitId}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="sr-only" htmlFor="applicant-decision-status">
            Applicant decision status
          </label>
          <select
            id="applicant-decision-status"
            data-testid="leasing.applicant-detail.select.status"
            value={applicant.decisionStatus}
            onChange={(e) =>
              updateApplicant(applicant.id, {
                decisionStatus: e.target.value as ApplicantDecisionStatus,
              })
            }
            className="h-[36px] rounded-[4px] border border-[#cfd6dd] bg-white px-3 text-[13px] font-medium text-[#22292f]"
          >
            <option value="Undecided">Undecided</option>
            <option value="Approved">Approved</option>
            <option value="Deferred">Deferred</option>
            <option value="Rejected">Rejected</option>
          </select>

          <Button
            variant="primary"
            data-testid="leasing.applicant-detail.action.move-in-add-lease"
            onClick={() =>
              navigate(
                `/leasing/draft-leases/add?propertyId=${applicant.propertyId}&unitId=${applicant.unitId}&applicantId=${applicant.id}`
              )
            }
          >
            Add lease
          </Button>
        </div>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as typeof activeTab)}
        items={[
          { key: 'summary', label: 'Summary', testId: 'leasing.applicant-detail.tab.summary' },
          {
            key: 'application',
            label: 'Application',
            testId: 'leasing.applicant-detail.tab.application',
          },
          {
            key: 'screening',
            label: 'Screening',
            testId: 'leasing.applicant-detail.tab.screening',
          },
          {
            key: 'communications',
            label: 'Communications',
            testId: 'leasing.applicant-detail.tab.communications',
          },
          { key: 'notes', label: 'Notes', testId: 'leasing.applicant-detail.tab.notes' },
        ]}
      />

      {activeTab === 'summary' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)] lg:col-span-7">
            <h2 className="border-b border-[#e5eaee] pb-2.5 text-[16px] font-medium text-[#22292f]">
              Applicant summary
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">Email</dt>
                <dd className="mt-1 text-[#22292f]">{applicant.email || 'Not provided'}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">Phone</dt>
                <dd className="mt-1 text-[#22292f]">{applicant.phone || 'Not provided'}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">
                  Decision status
                </dt>
                <dd className="mt-1 font-medium text-[#22292f]">{applicant.decisionStatus}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">
                  Application status
                </dt>
                <dd className="mt-1 text-[#22292f]">{applicant.applicationStatus}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_2px_rgba(16,38,56,0.04)] lg:col-span-5">
            <h2 className="border-b border-[#e5eaee] pb-2.5 text-[16px] font-medium text-[#22292f]">
              Leasing checklist
            </h2>
            <ul className="mt-3.5 space-y-2.5 text-[13px]">
              <li className="flex items-center gap-2 text-[#22292f]">
                <CheckCircle2 className="h-4 w-4 text-[#66b376]" />
                <span>Applicant record created ({applicant.createdAt})</span>
              </li>
              <li className="flex items-center gap-2 text-[#5c6873]">
                <CheckCircle2
                  className={`h-4 w-4 ${
                    applicant.decisionStatus === 'Approved' ? 'text-[#66b376]' : 'text-[#cfd7de]'
                  }`}
                />
                <span>Decision: {applicant.decisionStatus}</span>
              </li>
              <li className="flex items-center gap-2 text-[#5c6873]">
                <CheckCircle2
                  className={`h-4 w-4 ${
                    applicant.applicationStatus === 'Manual' ? 'text-[#66b376]' : 'text-[#cfd7de]'
                  }`}
                />
                <span>Application: {applicant.applicationStatus}</span>
              </li>
            </ul>
          </section>
        </div>
      )}

      {activeTab === 'application' && (
        <section
          data-testid="leasing.applicant-detail.application-panel"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-6 shadow-[0_1px_2px_rgba(16,38,56,0.04)]"
        >
          <h2 className="text-[16px] font-medium text-[#22292f]">Rental application</h2>
          {applicant.applicationStatus === 'Manual' ? (
            <div className="mt-3 rounded-[4px] border border-[#b9dfc1] bg-[#edf8ef] p-4 text-[13px] text-[#216734]">
              Manual application recorded (automated tenant screening acknowledgement confirmed —
              no live credit/background bureau check is executed in the training sandbox).
            </div>
          ) : (
            <div className="mt-3 space-y-3 text-[13px] text-[#5c6873]">
              <p>This applicant has not submitted an online rental application.</p>
              <Button
                variant="secondary"
                data-testid="leasing.applicant-detail.action.manual-application"
                onClick={() => setManualAckModalOpen(true)}
              >
                Create manual application
              </Button>
            </div>
          )}
        </section>
      )}

      {activeTab === 'screening' && (
        <section
          data-testid="leasing.applicant-detail.screening-panel"
          className="rounded-[4px] border border-[#dce1e6] bg-white p-6 text-[13px] text-[#5c6873]"
        >
          <h2 className="text-[16px] font-medium text-[#22292f]">Tenant screening</h2>
          <p className="mt-2">
            Status: <strong className="text-[#22292f]">{applicant.screeningStatus}</strong>. Live
            TransUnion / credit & background screening is disabled in this independent training
            simulator.
          </p>
        </section>
      )}

      {(activeTab === 'communications' || activeTab === 'notes') && (
        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-6 text-[13px] text-[#5c6873]">
          No {activeTab} recorded for {applicant.name} yet.
        </section>
      )}

      {/* Manual application automated-screening acknowledgement modal (Lesson 11) */}
      {manualAckModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manual application screening acknowledgement"
          data-testid="leasing.applicant-detail.manual-app-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="w-full max-w-[480px] overflow-hidden rounded-[4px] bg-white shadow-[0_12px_32px_rgba(16,38,56,0.25)]">
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <div className="flex items-center gap-2 text-[16px] font-semibold text-[#22292f]">
                <ShieldAlert className="h-4 w-4 text-[#d48806]" />
                <span>Automated screening notice</span>
              </div>
              <button
                type="button"
                aria-label="Close manual application modal"
                onClick={() => setManualAckModalOpen(false)}
                className="rounded p-1 text-[#7a8793] hover:bg-[#e7ecf0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 py-4 text-[13px] leading-relaxed text-[#22292f]">
              <p>
                Entering a manual rental application bypasses online Applicant Center submission and
                does not run automated credit or background screening.
              </p>
              <p className="mt-2 text-[#5c6873]">
                Confirm to mark this application as <strong>Manual</strong> in the local training
                sandbox.
              </p>
            </div>
            <div className="flex justify-end gap-2.5 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button variant="secondary" onClick={() => setManualAckModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                data-testid="leasing.applicant-detail.manual-app.confirm"
                onClick={() => {
                  updateApplicant(applicant.id, {
                    applicationStatus: 'Manual',
                    manualApplicationAcknowledged: true,
                    screeningStatus: 'Manual acknowledgement recorded',
                  });
                  setManualAckModalOpen(false);
                }}
              >
                Acknowledge & continue
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
