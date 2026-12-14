import React, { useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MessageSquare, Search, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../../components/primitives/Button';
import { formatCurrency } from '../../utils/formatters';
import {
  DAYS_LEFT_BUCKET_OPTIONS,
  RENEWAL_OFFER_STATUS_OPTIONS,
  type DaysLeftBucket,
  formatFriendlyDate,
  selectAcceptedOffersQueue,
  selectMoveInsQueue,
  selectMoveOutsQueue,
  selectNotStartedRenewals,
  selectRenewalOffersQueue,
  selectVacanciesQueue,
  type NotStartedRenewalRow,
  type RenewalOfferQueueRow,
} from '../../utils/leasingLifecycle';
import type { RenewalOfferStatus } from '../../types/domain';
import { GenerateRenewalOffersModal } from '../../components/domain/leasing/GenerateRenewalOffersModal';
import { MoveOutTenantsModal } from '../../components/domain/leasing/MoveOutTenantsModal';

type TopTab = 'renewals' | 'leasing';
type RenewalsSubTab = 'not-started' | 'renewal-offers' | 'accepted-offers';
type LeasingSubTab = 'move-outs' | 'move-ins' | 'vacancies';

export const LeaseManagementPage: React.FC = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const tenants = useAppStore((s) => s.tenants);
  const applicants = useAppStore((s) => s.applicants);
  const leases = useAppStore((s) => s.leases);
  const renewalOffers = useAppStore((s) => s.renewalOffers);
  const moveOutRecords = useAppStore((s) => s.moveOutRecords);
  const vacancyComments = useAppStore((s) => s.vacancyComments);
  const updateRenewalOfferStatus = useAppStore((s) => s.updateRenewalOfferStatus);
  const updateRenewalOfferComment = useAppStore((s) => s.updateRenewalOfferComment);
  const updateMoveOutComment = useAppStore((s) => s.updateMoveOutComment);
  const setVacancyComment = useAppStore((s) => s.setVacancyComment);

  const isLeasingRoute = location.pathname.includes('/leasing/management');
  const paramTop = searchParams.get('tab') as TopTab | null;
  const paramSub = searchParams.get('sub');

  const [topTab, setTopTab] = useState<TopTab>(
    paramTop === 'renewals' || paramTop === 'leasing'
      ? paramTop
      : isLeasingRoute
        ? 'leasing'
        : 'renewals'
  );
  const [renewalsSub, setRenewalsSub] = useState<RenewalsSubTab>(
    paramSub === 'renewal-offers' || paramSub === 'accepted-offers'
      ? paramSub
      : 'not-started'
  );
  const [leasingSub, setLeasingSub] = useState<LeasingSubTab>(
    paramSub === 'move-ins' || paramSub === 'vacancies' ? paramSub : 'move-outs'
  );

  const [propertyFilter, setPropertyFilter] = useState('all');
  const [daysLeftBucket, setDaysLeftBucket] = useState<DaysLeftBucket>('all');
  const [offerStatusFilter, setOfferStatusFilter] = useState<RenewalOfferStatus | 'all'>('all');
  const [search, setSearch] = useState('');

  // Modals & notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [renewalModalRow, setRenewalModalRow] = useState<NotStartedRenewalRow | null>(null);
  const [moveOutModalRow, setMoveOutModalRow] = useState<NotStartedRenewalRow | null>(null);

  const [statusModalRow, setStatusModalRow] = useState<RenewalOfferQueueRow | null>(null);
  const [statusSelection, setStatusSelection] = useState<RenewalOfferStatus>('Accepted');
  const [statusComment, setStatusComment] = useState('');

  const [renewLeaseNoticeRow, setRenewLeaseNoticeRow] =
    useState<RenewalOfferQueueRow | null>(null);

  const [commentModal, setCommentModal] = useState<{
    kind: 'offer' | 'move-out' | 'vacancy';
    id: string;
    title: string;
    value: string;
  } | null>(null);

  const filter = useMemo(
    () => ({
      propertyId: propertyFilter,
      daysLeftBucket,
      offerStatus: offerStatusFilter,
      search,
    }),
    [propertyFilter, daysLeftBucket, offerStatusFilter, search]
  );

  const notStartedQ = useMemo(
    () =>
      selectNotStartedRenewals(
        { leases, properties, units, tenants, renewalOffers, moveOutRecords },
        filter
      ),
    [leases, properties, units, tenants, renewalOffers, moveOutRecords, filter]
  );

  const renewalOffersQ = useMemo(
    () =>
      selectRenewalOffersQueue(
        { leases, properties, units, tenants, renewalOffers },
        filter
      ),
    [leases, properties, units, tenants, renewalOffers, filter]
  );

  const acceptedOffersQ = useMemo(
    () =>
      selectAcceptedOffersQueue(
        { leases, properties, units, tenants, renewalOffers },
        filter
      ),
    [leases, properties, units, tenants, renewalOffers, filter]
  );

  const moveOutsQ = useMemo(
    () =>
      selectMoveOutsQueue(
        { moveOutRecords, leases, properties, units, tenants },
        filter
      ),
    [moveOutRecords, leases, properties, units, tenants, filter]
  );

  const moveInsQ = useMemo(
    () => selectMoveInsQueue({ leases, properties, units, tenants, applicants }, filter),
    [leases, properties, units, tenants, applicants, filter]
  );

  const vacanciesQ = useMemo(
    () => selectVacanciesQueue({ units, properties, vacancyComments }, filter),
    [units, properties, vacancyComments, filter]
  );

  const activeMatchCount = useMemo(() => {
    if (topTab === 'renewals') {
      if (renewalsSub === 'not-started') return notStartedQ.filteredMatchCount;
      if (renewalsSub === 'renewal-offers') return renewalOffersQ.filteredMatchCount;
      return acceptedOffersQ.filteredMatchCount;
    }
    if (leasingSub === 'move-outs') return moveOutsQ.filteredMatchCount;
    if (leasingSub === 'move-ins') return moveInsQ.filteredMatchCount;
    return vacanciesQ.filteredMatchCount;
  }, [
    topTab,
    renewalsSub,
    leasingSub,
    notStartedQ.filteredMatchCount,
    renewalOffersQ.filteredMatchCount,
    acceptedOffersQ.filteredMatchCount,
    moveOutsQ.filteredMatchCount,
    moveInsQ.filteredMatchCount,
    vacanciesQ.filteredMatchCount,
  ]);

  const handleSaveOfferStatus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalRow) return;
    updateRenewalOfferStatus(
      statusModalRow.offer.id,
      statusSelection,
      statusComment.trim() || undefined
    );
    setStatusModalRow(null);
    setToastMessage(`Renewal offer status updated to ${statusSelection}`);
  };

  const handleSaveComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentModal) return;
    if (commentModal.kind === 'offer') {
      updateRenewalOfferComment(commentModal.id, commentModal.value.trim());
    } else if (commentModal.kind === 'move-out') {
      updateMoveOutComment(commentModal.id, commentModal.value.trim());
    } else {
      setVacancyComment(commentModal.id, commentModal.value.trim());
    }
    setCommentModal(null);
  };

  return (
    <div data-testid="leasing.management.page">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-normal tracking-[-0.01em] text-[#22292f]">
          {topTab === 'renewals' ? 'Lease renewals' : 'Lease management'}
        </h1>
      </div>

      {/* Toast Banner (PR #14 exact "Tenants moved out" confirmation) */}
      {toastMessage && (
        <div
          role="status"
          data-testid="leasing.management.toast"
          className="mb-4 flex items-center justify-between rounded-[4px] border border-[#b7dfc0] bg-[#eef8f0] px-4 py-3 text-[13px] text-[#226635]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="font-medium">{toastMessage}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setToastMessage(null)}
            className="text-[#226635] hover:opacity-75"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top primary tabs: Renewals | Leasing */}
      <div className="mb-4 flex items-center gap-6 border-b border-[#dce1e6]">
        <button
          type="button"
          data-testid="leasing.management.top-tab.renewals"
          onClick={() => setTopTab('renewals')}
          className={`pb-2.5 text-[14px] font-medium transition-colors ${
            topTab === 'renewals'
              ? 'border-b-2 border-[#66b376] text-[#22292f]'
              : 'text-[#5c6873] hover:text-[#22292f]'
          }`}
        >
          Renewals
        </button>
        <button
          type="button"
          data-testid="leasing.management.top-tab.leasing"
          onClick={() => setTopTab('leasing')}
          className={`pb-2.5 text-[14px] font-medium transition-colors ${
            topTab === 'leasing'
              ? 'border-b-2 border-[#66b376] text-[#22292f]'
              : 'text-[#5c6873] hover:text-[#22292f]'
          }`}
        >
          Leasing
        </button>
      </div>

      {/* Sub-tabs with independent unfiltered tabCount badges matching 01-renewals.png */}
      {topTab === 'renewals' ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(
            [
              {
                id: 'not-started' as const,
                label: 'Not Started',
                count: notStartedQ.tabCount,
              },
              {
                id: 'renewal-offers' as const,
                label: 'Renewal offers',
                count: renewalOffersQ.tabCount,
              },
              {
                id: 'accepted-offers' as const,
                label: 'Accepted offers',
                count: acceptedOffersQ.tabCount,
              },
            ]
          ).map((sub) => {
            const active = renewalsSub === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                data-testid={`leasing.management.sub-tab.${sub.id}`}
                onClick={() => setRenewalsSub(sub.id)}
                className={`flex items-center gap-2 rounded-[3px] border px-3.5 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? 'border-[#2a3b4c] bg-[#2a3b4c] text-white'
                    : 'border-[#cfd7de] bg-white text-[#3d4852] hover:bg-[#f4f7f9]'
                }`}
              >
                <span>{sub.label}</span>
                <span
                  data-testid={`leasing.management.tab-count.${sub.id}`}
                  className={`rounded-[2px] px-1.5 py-0.5 text-[11px] font-semibold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#edf1f4] text-[#4a5560]'
                  }`}
                >
                  {sub.count}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'move-outs' as const, label: 'Move outs', count: moveOutsQ.tabCount },
              { id: 'move-ins' as const, label: 'Move ins', count: moveInsQ.tabCount },
              { id: 'vacancies' as const, label: 'Vacancies', count: vacanciesQ.tabCount },
            ]
          ).map((sub) => {
            const active = leasingSub === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                data-testid={`leasing.management.sub-tab.${sub.id}`}
                onClick={() => setLeasingSub(sub.id)}
                className={`flex items-center gap-2 rounded-[3px] border px-3.5 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? 'border-[#2a3b4c] bg-[#2a3b4c] text-white'
                    : 'border-[#cfd7de] bg-white text-[#3d4852] hover:bg-[#f4f7f9]'
                }`}
              >
                <span>{sub.label}</span>
                <span
                  data-testid={`leasing.management.tab-count.${sub.id}`}
                  className={`rounded-[2px] px-1.5 py-0.5 text-[11px] font-semibold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#edf1f4] text-[#4a5560]'
                  }`}
                >
                  {sub.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Filter toolbar (Property, 8-bucket Days left, Search, independent N matches counter) */}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[4px] border border-[#dce1e6] bg-white p-3.5">
        <select
          aria-label="Filter by property"
          data-testid="leasing.management.filter.property"
          value={propertyFilter}
          onChange={(e) => setPropertyFilter(e.target.value)}
          className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f]"
        >
          <option value="all">All properties</option>
          {properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        {topTab === 'renewals' && (
          <select
            aria-label="Filter by days left"
            data-testid="leasing.management.filter.days-left"
            value={daysLeftBucket}
            onChange={(e) => setDaysLeftBucket(e.target.value as DaysLeftBucket)}
            className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f]"
          >
            {DAYS_LEFT_BUCKET_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}

        {topTab === 'renewals' && renewalsSub === 'renewal-offers' && (
          <select
            aria-label="Filter by offer status"
            data-testid="leasing.management.filter.offer-status"
            value={offerStatusFilter}
            onChange={(e) =>
              setOfferStatusFilter(e.target.value as RenewalOfferStatus | 'all')
            }
            className="h-[34px] rounded-[3px] border border-[#cfd7de] bg-white px-3 text-[13px] text-[#22292f]"
          >
            <option value="all">All offer statuses</option>
            {RENEWAL_OFFER_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        )}

        <div className="relative min-w-[200px] max-w-[300px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8793]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lease, unit, or tenant..."
            data-testid="leasing.management.filter.search"
            className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white pr-3 pl-8 text-[13px]"
          />
        </div>

        <div
          data-testid="leasing.management.match-count"
          className="ml-auto text-[12.5px] font-medium text-[#5c6873]"
        >
          {activeMatchCount} {activeMatchCount === 1 ? 'match' : 'matches'}
        </div>
      </div>

      {/* Queue Tables */}
      <div className="overflow-x-auto rounded-[4px] border border-[#dce1e6] bg-white">
        {/* 1. Renewals -> Not Started */}
        {topTab === 'renewals' && renewalsSub === 'not-started' && (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#dce1e6] bg-[#f7f9fa] text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-3">Lease / Unit</th>
                <th className="px-4 py-3">Tenants</th>
                <th className="px-4 py-3">Days left</th>
                <th className="px-4 py-3">Lease ends</th>
                <th className="px-4 py-3 text-right">Current rent</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {notStartedQ.rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#6d7a86]">
                    No leases match the current renewal filter.
                  </td>
                </tr>
              ) : (
                notStartedQ.rows.map((row) => (
                  <tr
                    key={row.lease.id}
                    data-testid={`leasing.not-started.row.${row.lease.id}`}
                    className="border-b border-[#eceff2] hover:bg-[#f7fafc]"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/rentals/leases/${row.lease.id}`}
                        className="font-medium text-[#2d72b8] hover:underline"
                      >
                        {row.property?.name ?? 'Property'} - {row.unit?.label ?? row.lease.unitId}
                      </Link>
                      <div className="text-[11.5px] text-[#6d7a86]">{row.lease.leaseType}</div>
                    </td>
                    <td className="px-4 py-3 text-[#22292f]">
                      {row.tenants.map((t) => t.name).join(', ') || row.lease.displayName}
                    </td>
                    <td className="px-4 py-3 text-[#3d4852]">
                      {row.daysLeft === null ? 'At will' : `${row.daysLeft} days`}
                    </td>
                    <td className="px-4 py-3 text-[#3d4852]">
                      {formatFriendlyDate(row.lease.endDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-[#22292f]">
                      {row.lease.rentAmount !== null
                        ? formatCurrency(row.lease.rentAmount)
                        : 'Unknown'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          data-testid={`leasing.not-started.generate-offer.${row.lease.id}`}
                          onClick={() => setRenewalModalRow(row)}
                        >
                          Generate renewal offers
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          data-testid={`leasing.not-started.move-out.${row.lease.id}`}
                          onClick={() => setMoveOutModalRow(row)}
                        >
                          Move out tenants
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {/* 2. Renewals -> Renewal offers (PR #13: Accepted stays here with Renew Lease button!) */}
        {topTab === 'renewals' && renewalsSub === 'renewal-offers' && (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#dce1e6] bg-[#f7f9fa] text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-3">Lease / Unit</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Offer terms</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3">Comments</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {renewalOffersQ.rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#6d7a86]">
                    No renewal offers generated yet.
                  </td>
                </tr>
              ) : (
                renewalOffersQ.rows.map((row) => (
                  <tr
                    key={row.offer.id}
                    data-testid={`leasing.renewal-offers.row.${row.offer.id}`}
                    className="border-b border-[#eceff2] hover:bg-[#f7fafc]"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/rentals/leases/${row.lease.id}`}
                        className="font-medium text-[#2d72b8] hover:underline"
                      >
                        {row.property?.name ?? 'Property'} - {row.unit?.label ?? row.lease.unitId}
                      </Link>
                      <div className="text-[11.5px] text-[#6d7a86]">
                        {row.tenants.map((t) => t.name).join(', ')}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        data-testid={`leasing.renewal-offers.status.${row.offer.id}`}
                        className={`inline-block rounded-[3px] px-2 py-0.5 text-[11.5px] font-semibold ${
                          row.offer.status === 'Accepted'
                            ? 'border border-[#b7dfc0] bg-[#eef8f0] text-[#226635]'
                            : row.offer.status === 'Declined'
                              ? 'border border-[#f0c2be] bg-[#fdf2f1] text-[#a32c22]'
                              : 'border border-[#f2d39c] bg-[#fff9ec] text-[#8a5d10]'
                        }`}
                      >
                        {row.offer.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[12px] text-[#3d4852]">
                      {row.offer.offers.map((opt) => (
                        <div key={opt.id}>
                          <strong>{opt.label}:</strong> {opt.leaseType}
                          {opt.durationMonths ? ` (${opt.durationMonths}m)` : ''} ·{' '}
                          {formatCurrency(opt.rentAmount)}
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 text-[#3d4852]">
                      {row.offer.offerExpirationDate
                        ? formatFriendlyDate(row.offer.offerExpirationDate)
                        : 'Unknown'}
                    </td>
                    <td className="px-4 py-3 text-[#5c6873]">
                      <div className="flex items-center gap-2">
                        <span>{row.offer.comments || '—'}</span>
                        <button
                          type="button"
                          title="Edit comment"
                          onClick={() =>
                            setCommentModal({
                              kind: 'offer',
                              id: row.offer.id,
                              title: 'Renewal offer comment',
                              value: row.offer.comments ?? '',
                            })
                          }
                          className="text-[#7a8793] hover:text-[#2d72b8]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          data-testid={`leasing.renewal-offers.update-status.${row.offer.id}`}
                          onClick={() => {
                            setStatusModalRow(row);
                            setStatusSelection(row.offer.status);
                            setStatusComment(row.offer.comments ?? '');
                          }}
                        >
                          Update offer status
                        </Button>
                        {row.offer.status === 'Accepted' && (
                          <Button
                            variant="primary"
                            size="sm"
                            data-testid={`leasing.renewal-offers.renew-lease.${row.offer.id}`}
                            onClick={() => setRenewLeaseNoticeRow(row)}
                          >
                            Renew Lease
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {/* 3. Renewals -> Accepted offers (PR #13: remains 0 matches after status-only Accepted!) */}
        {topTab === 'renewals' && renewalsSub === 'accepted-offers' && (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#dce1e6] bg-[#f7f9fa] text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-3">Lease / Unit</th>
                <th className="px-4 py-3">Tenants</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            </thead>
            <tbody>
              {acceptedOffersQ.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    data-testid="leasing.accepted-offers.empty"
                    className="px-4 py-10 text-center text-[#6d7a86]"
                  >
                    0 matches — Accepted offers appear here only after a tenant-portal acceptance
                    or separate Renew Lease conversion completes.
                  </td>
                </tr>
              ) : (
                acceptedOffersQ.rows.map((row) => (
                  <tr key={row.offer.id} className="border-b border-[#eceff2]">
                    <td className="px-4 py-3 font-medium text-[#2d72b8]">
                      {row.property?.name} - {row.unit?.label}
                    </td>
                    <td className="px-4 py-3">{row.tenants.map((t) => t.name).join(', ')}</td>
                    <td className="px-4 py-3">{row.offer.status}</td>
                    <td className="px-4 py-3">{row.offer.updatedAt ?? row.offer.createdAt}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {/* 4. Leasing -> Move outs (PR #14 exact readback: Notice given, blank Comments, blank Next lease) */}
        {topTab === 'leasing' && leasingSub === 'move-outs' && (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#dce1e6] bg-[#f7f9fa] text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Move-out date</th>
                <th className="px-4 py-3">Property / Unit</th>
                <th className="px-4 py-3">Tenants</th>
                <th className="px-4 py-3">Next lease</th>
                <th className="px-4 py-3">Comments</th>
              </tr>
            </thead>
            <tbody>
              {moveOutsQ.rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#6d7a86]">
                    No move-outs scheduled.
                  </td>
                </tr>
              ) : (
                moveOutsQ.rows.map((row) => (
                  <tr
                    key={row.record.id}
                    data-testid={`leasing.move-outs.row.${row.record.leaseId}`}
                    className="border-b border-[#eceff2] hover:bg-[#f7fafc]"
                  >
                    <td className="px-4 py-3">
                      <span
                        data-testid={`leasing.move-outs.status.${row.record.leaseId}`}
                        className="inline-block rounded-[3px] border border-[#f2d39c] bg-[#fff9ec] px-2 py-0.5 text-[11.5px] font-semibold text-[#8a5d10]"
                      >
                        {row.record.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#22292f]">
                      {formatFriendlyDate(row.record.moveOutDate)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/rentals/leases/${row.record.leaseId}`}
                        className="font-medium text-[#2d72b8] hover:underline"
                      >
                        {row.property?.name ?? 'Property'} - {row.unit?.label ?? row.record.unitId}
                      </Link>
                      <div className="text-[11.5px] text-[#6d7a86]">
                        Notice given: {formatFriendlyDate(row.record.noticeGivenDate)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#22292f]">
                      {row.tenants.map((t) => t.name).join(', ')}
                    </td>
                    <td
                      data-testid={`leasing.move-outs.next-lease.${row.record.leaseId}`}
                      className="px-4 py-3 text-[#5c6873]"
                    >
                      {row.nextLeaseLabel}
                    </td>
                    <td className="px-4 py-3 text-[#5c6873]">
                      <div className="flex items-center gap-2">
                        <span data-testid={`leasing.move-outs.comments.${row.record.leaseId}`}>
                          {row.record.queueComments ?? ''}
                        </span>
                        <button
                          type="button"
                          title="Add or edit move-out comment"
                          data-testid={`leasing.move-outs.edit-comment.${row.record.leaseId}`}
                          onClick={() =>
                            setCommentModal({
                              kind: 'move-out',
                              id: row.record.id,
                              title: 'Move-out queue comment',
                              value: row.record.queueComments ?? '',
                            })
                          }
                          className="text-[#7a8793] hover:text-[#2d72b8]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {/* 5. Leasing -> Move ins (PR #14: Draft lease with Dec 31, 2026 appears here) */}
        {topTab === 'leasing' && leasingSub === 'move-ins' && (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#dce1e6] bg-[#f7f9fa] text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-3">Move-in date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Property / Unit</th>
                <th className="px-4 py-3">Tenants</th>
                <th className="px-4 py-3 text-right">Rent</th>
              </tr>
            </thead>
            <tbody>
              {moveInsQ.rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#6d7a86]">
                    No upcoming move-ins found.
                  </td>
                </tr>
              ) : (
                moveInsQ.rows.map((row) => (
                  <tr
                    key={row.lease.id}
                    data-testid={`leasing.move-ins.row.${row.lease.id}`}
                    className="border-b border-[#eceff2] hover:bg-[#f7fafc]"
                  >
                    <td
                      data-testid={`leasing.move-ins.date.${row.lease.id}`}
                      className="px-4 py-3 font-medium text-[#22292f]"
                    >
                      {row.moveInDateLabel}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        data-testid={`leasing.move-ins.status.${row.lease.id}`}
                        className="inline-block rounded-[3px] border border-[#dce1e6] bg-[#f4f6f8] px-2 py-0.5 text-[11.5px] font-medium text-[#4a5560]"
                      >
                        {row.statusLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/rentals/leases/${row.lease.id}`}
                        className="font-medium text-[#2d72b8] hover:underline"
                      >
                        {row.property?.name ?? 'Property'} - {row.unit?.label ?? row.lease.unitId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#22292f]">
                      {row.participantNames.join(', ') || row.lease.displayName}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-[#22292f]">
                      {row.lease.rentAmount !== null
                        ? formatCurrency(row.lease.rentAmount)
                        : 'Unknown'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {/* 6. Leasing -> Vacancies */}
        {topTab === 'leasing' && leasingSub === 'vacancies' && (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#dce1e6] bg-[#f7f9fa] text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-3">Property / Unit</th>
                <th className="px-4 py-3">Listing status</th>
                <th className="px-4 py-3 text-right">Market rent</th>
                <th className="px-4 py-3">Comments</th>
              </tr>
            </thead>
            <tbody>
              {vacanciesQ.rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-[#6d7a86]">
                    No vacant units match the current filter.
                  </td>
                </tr>
              ) : (
                vacanciesQ.rows.map((row) => (
                  <tr
                    key={row.unit.id}
                    data-testid={`leasing.vacancies.row.${row.unit.id}`}
                    className="border-b border-[#eceff2] hover:bg-[#f7fafc]"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/rentals/properties/${row.unit.propertyId}/units/${row.unit.id}`}
                        className="font-medium text-[#2d72b8] hover:underline"
                      >
                        {row.property?.name ?? 'Property'} - {row.unit.label}
                      </Link>
                      <div className="text-[11.5px] text-[#6d7a86]">{row.unit.address}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/leasing/listings/${row.unit.id}`}
                        className="text-[12.5px] font-medium text-[#2d72b8] hover:underline"
                      >
                        {row.listingStatus}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-[#22292f]">
                      {row.marketRent !== null && row.marketRent !== undefined
                        ? formatCurrency(row.marketRent)
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-[#5c6873]">
                      <div className="flex items-center gap-2">
                        <span>{row.comment || '—'}</span>
                        <button
                          type="button"
                          title="Edit vacancy comment"
                          onClick={() =>
                            setCommentModal({
                              kind: 'vacancy',
                              id: row.unit.id,
                              title: 'Vacancy comment',
                              value: row.comment,
                            })
                          }
                          className="text-[#7a8793] hover:text-[#2d72b8]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Generate Renewal Offers Full-Screen Overlay */}
      {renewalModalRow && (
        <GenerateRenewalOffersModal
          lease={renewalModalRow.lease}
          property={renewalModalRow.property}
          unit={renewalModalRow.unit}
          tenants={renewalModalRow.tenants}
          onClose={() => setRenewalModalRow(null)}
          onSaved={() => {
            setRenewalModalRow(null);
            setRenewalsSub('renewal-offers');
            setToastMessage('Renewal offer saved as Not sent');
          }}
        />
      )}

      {/* Move Out Tenants Modal (PR #14 exact "Tenants moved out" toast) */}
      {moveOutModalRow && (
        <MoveOutTenantsModal
          lease={moveOutModalRow.lease}
          property={moveOutModalRow.property}
          unit={moveOutModalRow.unit}
          tenants={moveOutModalRow.tenants}
          onClose={() => setMoveOutModalRow(null)}
          onSuccess={(msg) => {
            setToastMessage(msg);
          }}
        />
      )}

      {/* Update Offer Status Modal (PR #13 status-only update) */}
      {statusModalRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Update offer status"
          data-testid="leasing.update-offer-status.modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <form
            onSubmit={handleSaveOfferStatus}
            className="w-full max-w-[460px] rounded-[4px] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <h3 className="text-[16px] font-semibold text-[#22292f]">Update offer status</h3>
              <button
                type="button"
                onClick={() => setStatusModalRow(null)}
                className="text-[#7a8793] hover:text-[#22292f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 px-5 py-4 text-[13px]">
              <div>
                <label
                  htmlFor="offer-status-select"
                  className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase"
                >
                  Offer status
                </label>
                <select
                  id="offer-status-select"
                  data-testid="leasing.update-offer-status.select"
                  value={statusSelection}
                  onChange={(e) => setStatusSelection(e.target.value as RenewalOfferStatus)}
                  className="h-[36px] w-full rounded-[3px] border border-[#cfd7de] bg-white px-3"
                >
                  {RENEWAL_OFFER_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="offer-status-comment"
                  className="mb-1 block text-[11px] font-semibold text-[#5c6873] uppercase"
                >
                  Comments
                </label>
                <textarea
                  id="offer-status-comment"
                  rows={2}
                  data-testid="leasing.update-offer-status.comment"
                  value={statusComment}
                  onChange={(e) => setStatusComment(e.target.value)}
                  className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2"
                />
              </div>
              <p className="rounded-[3px] border border-[#d8e6f2] bg-[#f4f8fc] px-3 py-2 text-[12px] text-[#35536b]">
                Updating status to <strong>Accepted</strong> records the response on this offer row
                and enables the separate <strong>Renew Lease</strong> action. It does not mutate
                the existing Active lease dates or generate eSignature documents automatically.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button variant="secondary" type="button" onClick={() => setStatusModalRow(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                data-testid="leasing.update-offer-status.save"
              >
                Save
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Renew Lease Training Step Notice */}
      {renewLeaseNoticeRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Renew Lease workflow notice"
          data-testid="leasing.renew-lease-notice.modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <div className="w-full max-w-[460px] rounded-[4px] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <h3 className="text-[16px] font-semibold text-[#22292f]">Renew Lease step</h3>
              <button
                type="button"
                onClick={() => setRenewLeaseNoticeRow(null)}
                className="text-[#7a8793] hover:text-[#22292f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 px-5 py-4 text-[13px] text-[#3d4852]">
              <p>
                <strong>Renew Lease</strong> is a separate step from recording an Accepted offer
                status. The original lease for{' '}
                <strong>
                  {renewLeaseNoticeRow.property?.name} - {renewLeaseNoticeRow.unit?.label}
                </strong>{' '}
                remains Active with its original dates ({renewLeaseNoticeRow.lease.startDate} –{' '}
                {renewLeaseNoticeRow.lease.endDate}) until a renewal lease is executed.
              </p>
              <p>
                You can inspect the existing lease directly via{' '}
                <Link
                  to={`/rentals/leases/${renewLeaseNoticeRow.lease.id}`}
                  className="font-medium text-[#2d72b8] hover:underline"
                >
                  Lease Summary
                </Link>
                .
              </p>
            </div>
            <div className="flex justify-end border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button
                variant="primary"
                type="button"
                onClick={() => setRenewLeaseNoticeRow(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Queue Comment Editor Modal */}
      {commentModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={commentModal.title}
          data-testid="leasing.comment.modal"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#102638]/55 p-4"
        >
          <form
            onSubmit={handleSaveComment}
            className="w-full max-w-[440px] rounded-[4px] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#dce1e6] bg-[#f7f9fa] px-5 py-3.5">
              <h3 className="text-[16px] font-semibold text-[#22292f]">{commentModal.title}</h3>
              <button
                type="button"
                onClick={() => setCommentModal(null)}
                className="text-[#7a8793] hover:text-[#22292f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 py-4">
              <textarea
                rows={3}
                data-testid="leasing.comment.input"
                value={commentModal.value}
                onChange={(e) =>
                  setCommentModal((prev) => (prev ? { ...prev, value: e.target.value } : null))
                }
                className="w-full rounded-[3px] border border-[#cfd7de] px-3 py-2 text-[13px]"
                placeholder="Enter queue comment..."
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e2e7ec] bg-[#f7f9fa] px-5 py-3">
              <Button variant="secondary" type="button" onClick={() => setCommentModal(null)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" data-testid="leasing.comment.save">
                Save comment
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
