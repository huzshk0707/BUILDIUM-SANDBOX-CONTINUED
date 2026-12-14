import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bell,
  Calendar,
  CreditCard,
  Download,
  FileText,
  Info,
  Phone,
  Shield,
  Users,
  Wrench,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  captureAsyncAccessContext,
  computeResidentBalanceSummary,
  getResidentPaymentHistory,
  getResidentVisibleAnnouncements,
  getResidentVisibleCalendarEvents,
  getResidentVisibleFiles,
  getResidentVisibleRequests,
  resolveAuthorizedResident,
  revalidateResidentDocumentAfterAwait,
} from '../../utils/roleIsolation';
import { formatCurrency } from '../../utils/formatters';
import { loadAndVerifyArtifactBytes } from '../../utils/documentBlobStore';
import { downloadBinaryFile } from '../../utils/pdfZipGenerator';
import type { PropertyFile } from '../../types/domain';

export const ResidentCenterPage: React.FC = () => {
  const { section = 'home' } = useParams<{ section?: string }>();
  const navigate = useNavigate();

  const tenants = useAppStore((s) => s.tenants);
  const leases = useAppStore((s) => s.leases);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const propertyFiles = useAppStore((s) => s.propertyFiles);
  const tasks = useAppStore((s) => s.tasks);
  const calendarEvents = useAppStore((s) => s.calendarEvents);
  const announcements = useAppStore((s) => s.announcements);
  const residentCenterContacts = useAppStore((s) => s.residentCenterContacts);
  const activePortalResidentId = useAppStore((s) => s.activePortalResidentId);

  const [boundaryNotice, setBoundaryNotice] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const resident = useMemo(
    () => resolveAuthorizedResident(tenants, activePortalResidentId),
    [tenants, activePortalResidentId]
  );

  const balanceSummary = useMemo(
    () =>
      resident
        ? computeResidentBalanceSummary(leases, properties, units, resident.id)
        : null,
    [resident, leases, properties, units]
  );

  const paymentHistory = useMemo(
    () => (resident ? getResidentPaymentHistory(leases, resident.id) : []),
    [resident, leases]
  );

  const visibleFiles = useMemo(
    () => (resident ? getResidentVisibleFiles(propertyFiles, leases, resident.id) : []),
    [resident, propertyFiles, leases]
  );

  const visibleRequests = useMemo(
    () => (resident ? getResidentVisibleRequests(tasks, leases, resident.id) : []),
    [resident, tasks, leases]
  );

  const visibleEvents = useMemo(
    () => (resident ? getResidentVisibleCalendarEvents(calendarEvents, leases, resident.id) : []),
    [resident, calendarEvents, leases]
  );

  const visibleAnnouncements = useMemo(
    () =>
      resident ? getResidentVisibleAnnouncements(announcements, leases, resident.id) : [],
    [resident, announcements, leases]
  );

  const handleDownloadDocument = async (file: PropertyFile) => {
    setDownloadError(null);
    if (file.isMetadataOnlySnapshot || !file.artifactId) {
      setDownloadError('This document has no stored binary bytes available for download.');
      return;
    }
    const capturedContext = captureAsyncAccessContext(useAppStore.getState());
    const verified = await loadAndVerifyArtifactBytes(
      file.artifactId,
      file.sha256,
      file.title || file.fileName,
      capturedContext.environmentId
    );

    // Revalidate role, active resident identity, environment, token, and current file authorization AFTER await
    const recheck = revalidateResidentDocumentAfterAwait(
      capturedContext,
      useAppStore.getState(),
      file.id
    );
    if (!recheck.ok) {
      setDownloadError(recheck.reason);
      return;
    }

    if (!verified.ok) {
      setDownloadError(verified.error);
      return;
    }
    downloadBinaryFile(verified.bytes, file.fileName, file.mimeType || 'application/octet-stream');
  };

  if (!resident || !balanceSummary) {
    return (
      <div
        data-testid="resident-center.empty-resident"
        className="rounded-[4px] border border-[#dce1e6] bg-white p-8 text-center"
      >
        <h1 className="text-[20px] font-medium text-[#22292f]">No active resident profile</h1>
        <p className="mt-2 text-[13px] text-[#5c6873]">
          The requested resident account was not found in this environment. Return to Staff View
          and select an existing tenant.
        </p>
      </div>
    );
  }

  const displayName = resident.searchAliases?.[0] ?? resident.name;
  const firstName = resident.firstName || displayName.split(/\s+/)[0] || displayName;
  const unitLabel =
    balanceSummary.primaryProperty && balanceSummary.primaryUnit
      ? `${balanceSummary.primaryProperty.name} - ${balanceSummary.primaryUnit.label}`
      : 'No active unit';

  // PAYMENTS VIEW (matches role-views/09-resident-payments-history-450.png)
  if (section === 'payments') {
    return (
      <div data-testid="resident-center.payments.page" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[24px] font-normal text-[#22292f]">Payments</h1>
            <p className="mt-0.5 text-[13px] text-[#5c6873]">
              Live lease ledger history for {unitLabel}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="resident-center.payments.action.make-payment"
              onClick={() =>
                setBoundaryNotice(
                  'Online rent payments and AutoPay setup are disabled in this offline training sandbox.'
                )
              }
              className="h-[36px] rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white hover:bg-[#55a265]"
            >
              Make payment
            </button>
            <button
              type="button"
              data-testid="resident-center.payments.action.email-statement"
              onClick={() =>
                setBoundaryNotice(
                  'Email statement delivery is disabled in this offline training sandbox.'
                )
              }
              className="h-[36px] rounded-[4px] border border-[#cfd7de] bg-white px-4 text-[13px] font-medium text-[#22292f] hover:bg-[#f4f7f9]"
            >
              Email statement
            </button>
          </div>
        </div>

        {boundaryNotice && (
          <div
            role="status"
            data-testid="resident-center.boundary-notice"
            className="flex items-start justify-between gap-3 rounded-[4px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-2.5 text-[12.5px] text-[#284b68]"
          >
            <span className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2d72b8]" />
              <span>{boundaryNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setBoundaryNotice(null)}
              className="text-[12px] font-medium text-[#2974a6] hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Payment History table */}
          <section className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white lg:col-span-8">
            <div className="border-b border-[#e5eaef] bg-[#f8fafb] px-5 py-3 text-[13.5px] font-medium text-[#22292f]">
              History
            </div>
            <table
              data-testid="resident-center.payments.table"
              className="w-full border-collapse text-left text-[13px]"
            >
              <thead>
                <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                  <th className="px-4 py-2.5">DATE</th>
                  <th className="px-4 py-2.5">DESCRIPTION</th>
                  <th className="px-4 py-2.5 text-right">AMOUNT</th>
                  <th className="px-4 py-2.5 text-right">BALANCE</th>
                </tr>
              </thead>
              <tbody>
                {paymentHistory.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[#6d7a87]">
                      No ledger charges or payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  paymentHistory.map((row) => (
                    <tr
                      key={row.id}
                      data-testid={`resident-center.payments.row.${row.id}`}
                      className="border-b border-[#eef1f4] last:border-b-0"
                    >
                      <td className="px-4 py-3 text-[#5c6873]">{row.date}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#22292f]">{row.title}</div>
                        <div className="text-[12px] text-[#6d7a87]">{row.memo}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-[#22292f]">
                        {row.signedAmount < 0
                          ? `(${formatCurrency(Math.abs(row.signedAmount))})`
                          : formatCurrency(row.signedAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-[#22292f]">
                        {formatCurrency(row.runningBalance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          {/* Right: Balance & Lease info summary */}
          <div className="space-y-4 lg:col-span-4">
            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
              <div className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                Current balance
              </div>
              <div
                data-testid="resident-center.payments.current-balance"
                className="mt-1.5 text-[28px] font-semibold text-[#22292f]"
              >
                {formatCurrency(balanceSummary.currentBalance)}
              </div>
              <div className="mt-3 space-y-1.5 border-t border-[#eef1f4] pt-3 text-[12.5px] text-[#5c6873]">
                <div className="flex justify-between">
                  <span>Total charges</span>
                  <span className="font-medium text-[#22292f]">
                    {formatCurrency(balanceSummary.totalCharges)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Total payments</span>
                  <span className="font-medium text-[#22292f]">
                    {formatCurrency(balanceSummary.totalPayments)}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 text-[13px]">
              <h2 className="mb-2 text-[14px] font-medium text-[#22292f]">Lease information</h2>
              <div className="space-y-1 text-[#5c6873]">
                <div className="font-medium text-[#22292f]">{unitLabel}</div>
                {balanceSummary.primaryLease && (
                  <>
                    <div>
                      Term: {balanceSummary.primaryLease.startDate || '—'} –{' '}
                      {balanceSummary.primaryLease.endDate || 'At will'}
                    </div>
                    <div>
                      Monthly rent:{' '}
                      {balanceSummary.primaryLease.rentAmount !== null
                        ? formatCurrency(balanceSummary.primaryLease.rentAmount)
                        : '—'}
                    </div>
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  // DOCUMENTS VIEW (strictly isolated to sharedWithTenants === true at resident's property!)
  if (section === 'documents') {
    return (
      <div data-testid="resident-center.documents.page" className="space-y-4">
        <div>
          <h1 className="text-[24px] font-normal text-[#22292f]">Documents</h1>
          <p className="mt-0.5 text-[13px] text-[#5c6873]">
            Files explicitly shared with Tenants for {unitLabel}.
          </p>
        </div>

        {!balanceSummary.hasActiveLease && (
          <div
            data-testid="resident-center.audience-safeguard"
            className="flex items-start gap-2 rounded-[4px] border border-[#cde0ee] bg-[#f3f8fc] px-4 py-2.5 text-[12px] text-[#35536b]"
          >
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Local simulator safeguard: current property-wide documents are restricted to active
              leases. Former and future tenants retain historical payment visibility without
              automatic access to current property documents.
            </span>
          </div>
        )}

        {downloadError && (
          <div className="rounded-[4px] border border-[#f0c2be] bg-[#fdf2f1] px-4 py-2.5 text-[13px] text-[#a32c22]">
            {downloadError}
          </div>
        )}

        <section className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white">
          <div className="border-b border-[#e5eaef] bg-[#f8fafb] px-5 py-3 text-[13px] font-medium text-[#22292f]">
            Shared Documents ({visibleFiles.length})
          </div>
          <table
            data-testid="resident-center.documents.table"
            className="w-full border-collapse text-left text-[13px]"
          >
            <thead>
              <tr className="border-b border-[#e2e7ec] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-5 py-2.5">TITLE</th>
                <th className="px-4 py-2.5">CATEGORY</th>
                <th className="px-4 py-2.5">UPDATED</th>
                <th className="px-5 py-2.5 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {visibleFiles.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-[#6d7a87]">
                    No documents have been shared with Tenants for your property yet.
                  </td>
                </tr>
              ) : (
                visibleFiles.map((file) => (
                  <tr
                    key={file.id}
                    data-testid={`resident-center.documents.row.${file.id}`}
                    className="border-b border-[#eef1f4] last:border-b-0"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2 font-medium text-[#22292f]">
                        <FileText className="h-4 w-4 text-[#2974a6]" />
                        <span>{file.title || file.fileName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#5c6873]">{file.category}</td>
                    <td className="px-4 py-3 text-[#5c6873]">
                      {file.updatedAt || file.uploadedAt || '—'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDownloadDocument(file)}
                        className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#cfd7de] bg-white px-3 py-1 text-[12px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>
    );
  }

  // REQUESTS VIEW (isolated to this resident)
  if (section === 'requests') {
    return (
      <div data-testid="resident-center.requests.page" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[24px] font-normal text-[#22292f]">Requests</h1>
            <p className="mt-0.5 text-[13px] text-[#5c6873]">
              Maintenance and general requests submitted for your unit.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setBoundaryNotice(
                'Submitting new requests from Resident Center preview is read-only in this offline pass. Create resident requests from Staff View → Tasks.'
              )
            }
            className="h-[36px] rounded-[4px] bg-[#66b376] px-4 text-[13px] font-medium text-white hover:bg-[#55a265]"
          >
            Create request
          </button>
        </div>

        {boundaryNotice && (
          <div className="rounded-[4px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-2.5 text-[12.5px] text-[#284b68]">
            {boundaryNotice}
          </div>
        )}

        <section className="rounded-[4px] border border-[#dce1e6] bg-white">
          <div className="border-b border-[#e5eaef] bg-[#f8fafb] px-5 py-3 text-[13px] font-medium text-[#22292f]">
            Your requests ({visibleRequests.length})
          </div>
          {visibleRequests.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13px] text-[#6d7a87]">
              You have no open maintenance or general requests.
            </div>
          ) : (
            <ul className="divide-y divide-[#eef1f4]">
              {visibleRequests.map((req) => (
                <li
                  key={req.id}
                  data-testid={`resident-center.requests.row.${req.id}`}
                  className="flex items-center justify-between px-5 py-3 text-[13px]"
                >
                  <div>
                    <div className="font-medium text-[#22292f]">{req.subject}</div>
                    <div className="text-[12px] text-[#6d7a87]">
                      {req.category} · Created {req.createdDate || '—'}
                    </div>
                  </div>
                  <span className="rounded bg-[#eef2f6] px-2 py-0.5 text-[11.5px] font-medium text-[#3d4852]">
                    {req.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  // ANNOUNCEMENTS, CONTACTS, COMMUNITY, CALENDAR, RENTERS INSURANCE
  if (section !== 'home') {
    if (section === 'announcements') {
      return (
        <div data-testid="resident-center.announcements.page" className="space-y-4">
          <h1 className="text-[24px] font-normal text-[#22292f]">Announcements</h1>
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
            {!balanceSummary.hasActiveLease ? (
              <p
                data-testid="resident-center.announcements.inactive-safeguard"
                className="text-[13px] text-[#6d7a87]"
              >
                Local simulator safeguard: current property announcements are only shown to
                residents with an Active lease.
              </p>
            ) : visibleAnnouncements.length === 0 ? (
              <p className="text-[13px] text-[#6d7a87]">No current announcements.</p>
            ) : (
              <ul className="divide-y divide-[#eef1f4] text-[13px]">
                {visibleAnnouncements.map((a) => (
                  <li key={a.id} className="py-3">
                    <div className="font-medium text-[#22292f]">{a.displayLabel}</div>
                    <div className="text-[12px] text-[#6d7a87]">
                      Posted {a.createdDate} · Status: {a.status}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      );
    }

    if (section === 'contacts') {
      return (
        <div data-testid="resident-center.contacts.page" className="space-y-4">
          <h1 className="text-[24px] font-normal text-[#22292f]">Contacts</h1>
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
            {residentCenterContacts.length === 0 ? (
              <div className="flex items-center gap-2.5 text-[13px] text-[#6d7a87]">
                <Phone className="h-4 w-4 text-[#7a8793]" />
                <span>Property management office: Local Training Sandbox (offline only)</span>
              </div>
            ) : (
              <ul className="divide-y divide-[#eef1f4] text-[13px]">
                {residentCenterContacts.map((c) => (
                  <li key={c.id} className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-[#22292f]">{c.displayLabel}</span>
                    <span className="text-[#6d7a87]">{c.category}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      );
    }

    if (section === 'calendar') {
      return (
        <div data-testid="resident-center.calendar.page" className="space-y-4">
          <h1 className="text-[24px] font-normal text-[#22292f]">Calendar</h1>
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
            {visibleEvents.length === 0 ? (
              <p className="text-[13px] text-[#6d7a87]">
                No upcoming community events scheduled for your property.
              </p>
            ) : (
              <ul className="divide-y divide-[#eef1f4] text-[13px]">
                {visibleEvents.map((ev) => (
                  <li key={ev.id} className="py-2.5">
                    <div className="font-medium text-[#22292f]">{ev.title}</div>
                    <div className="text-[12px] text-[#6d7a87]">{ev.date}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      );
    }

    if (section === 'renters-insurance') {
      return (
        <div data-testid="resident-center.insurance.page" className="space-y-4">
          <h1 className="text-[24px] font-normal text-[#22292f]">Renters Insurance</h1>
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-6">
            <div className="flex items-start gap-3">
              <Shield className="mt-0.5 h-6 w-6 text-[#2f9a87]" />
              <div>
                <h2 className="text-[15px] font-medium text-[#22292f]">
                  Renters insurance enrollment (offline preview)
                </h2>
                <p className="mt-1 text-[13px] text-[#5c6873]">
                  External renters insurance carrier integrations and policy purchases are disabled
                  in this offline training sandbox.
                </p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div data-testid="resident-center.community.page" className="space-y-4">
        <h1 className="text-[24px] font-normal text-[#22292f]">Community</h1>
        <div className="rounded-[4px] border border-[#dce1e6] bg-white p-6 text-[13px] text-[#6d7a87]">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span>Community discussions are preview-only in this offline training sandbox.</span>
          </div>
        </div>
      </div>
    );
  }

  // HOME VIEW (matches role-views/03-resident-center-home.png)
  return (
    <div data-testid="resident-center.home.page" className="space-y-5">
      <div>
        <h1
          data-testid="resident-center.greeting"
          className="text-[26px] font-normal text-[#22292f]"
        >
          Hello, {firstName}!
        </h1>
        <p className="mt-0.5 text-[13px] text-[#5c6873]">{unitLabel}</p>
      </div>

      {boundaryNotice && (
        <div
          role="status"
          data-testid="resident-center.boundary-notice"
          className="flex items-start justify-between gap-3 rounded-[4px] border border-[#c8ddef] bg-[#f2f7fc] px-4 py-2.5 text-[12.5px] text-[#284b68]"
        >
          <span className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2d72b8]" />
            <span>{boundaryNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setBoundaryNotice(null)}
            className="text-[12px] font-medium text-[#2974a6] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left main column */}
        <div className="space-y-5 lg:col-span-8">
          {/* Balance Card */}
          <section
            data-testid="resident-center.home.balance-card"
            className="rounded-[4px] border border-[#dce1e6] bg-white p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#6d7a87] uppercase">
                  Current balance
                </div>
                <div
                  data-testid="resident-center.home.balance"
                  className="mt-1 text-[32px] font-semibold text-[#22292f]"
                >
                  {formatCurrency(balanceSummary.currentBalance)}
                </div>
                <button
                  type="button"
                  data-testid="resident-center.home.view-payments"
                  onClick={() => navigate('/resident-center/payments')}
                  className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-[#2974a6] hover:underline"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>View payment history</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  setBoundaryNotice(
                    'Online rent payments are disabled in this offline training sandbox.'
                  )
                }
                className="h-[36px] rounded-[4px] bg-[#66b376] px-5 text-[13px] font-medium text-white hover:bg-[#55a265]"
              >
                Make payment
              </button>
            </div>
          </section>

          {/* Open requests card */}
          <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[15px] font-medium text-[#22292f]">
                <Wrench className="h-4 w-4 text-[#5c6873]" />
                <span>Open requests ({visibleRequests.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('/resident-center/requests')}
                className="text-[12.5px] font-medium text-[#2974a6] hover:underline"
              >
                View all
              </button>
            </div>
            {visibleRequests.length === 0 ? (
              <p className="text-[13px] text-[#6d7a87]">No open requests for your unit.</p>
            ) : (
              <ul className="divide-y divide-[#eef1f4] text-[13px]">
                {visibleRequests.slice(0, 3).map((req) => (
                  <li key={req.id} className="flex items-center justify-between py-2">
                    <span className="font-medium text-[#22292f]">{req.subject}</span>
                    <span className="text-[12px] text-[#6d7a87]">{req.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* New announcements & Upcoming events */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
              <h2 className="mb-2 flex items-center gap-2 text-[15px] font-medium text-[#22292f]">
                <Bell className="h-4 w-4 text-[#5c6873]" />
                <span>New announcements</span>
              </h2>
              {visibleAnnouncements.length === 0 ? (
                <p className="text-[13px] text-[#6d7a87]">No new announcements.</p>
              ) : (
                <p className="text-[13px] text-[#22292f]">
                  {visibleAnnouncements[0].displayLabel}
                </p>
              )}
            </section>

            <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
              <h2 className="mb-2 flex items-center gap-2 text-[15px] font-medium text-[#22292f]">
                <Calendar className="h-4 w-4 text-[#5c6873]" />
                <span>Upcoming events</span>
              </h2>
              {visibleEvents.length === 0 ? (
                <p className="text-[13px] text-[#6d7a87]">No upcoming events.</p>
              ) : (
                <p className="text-[13px] text-[#22292f]">
                  {visibleEvents[0].title} ({visibleEvents[0].date})
                </p>
              )}
            </section>
          </div>
        </div>

        {/* Right rail */}
        <div className="space-y-5 lg:col-span-4">
          <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5">
            <div className="flex items-center gap-2 text-[15px] font-medium text-[#22292f]">
              <Shield className="h-4 w-4 text-[#2f9a87]" />
              <span>Renters Insurance</span>
            </div>
            <p className="mt-1.5 text-[12.5px] text-[#5c6873]">
              Protect your personal belongings with a renters insurance policy.
            </p>
            <button
              type="button"
              data-testid="resident-center.home.insurance-setup"
              onClick={() =>
                setBoundaryNotice(
                  'Renters insurance policy enrollment is preview-only in this offline training sandbox.'
                )
              }
              className="mt-3 h-[34px] rounded-[4px] border border-[#cfd7de] bg-white px-4 text-[12.5px] font-medium text-[#22292f] hover:bg-[#f4f7f9]"
            >
              Set up
            </button>
          </section>

          <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 text-[13px]">
            <h2 className="mb-2.5 text-[15px] font-medium text-[#22292f]">Lease information</h2>
            <dl className="space-y-2 text-[#5c6873]">
              <div>
                <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">Unit</dt>
                <dd className="text-[#22292f]">{unitLabel}</dd>
              </div>
              {balanceSummary.primaryLease && (
                <>
                  <div>
                    <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">
                      Lease term
                    </dt>
                    <dd className="text-[#22292f]">
                      {balanceSummary.primaryLease.startDate || '—'} –{' '}
                      {balanceSummary.primaryLease.endDate || 'At will'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold text-[#6d7a87] uppercase">
                      Shared documents
                    </dt>
                    <dd>
                      <button
                        type="button"
                        onClick={() => navigate('/resident-center/documents')}
                        className="font-medium text-[#2974a6] hover:underline"
                      >
                        {visibleFiles.length} shared file{visibleFiles.length === 1 ? '' : 's'}
                      </button>
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
};
