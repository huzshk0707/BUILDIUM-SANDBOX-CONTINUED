import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Plus, Search } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../../components/primitives/Button';
import { formatCurrency } from '../../utils/formatters';
import { resolveLeaseParticipantNames } from '../../utils/leasingLifecycle';

export const DraftLeasesPage: React.FC = () => {
  const navigate = useNavigate();
  const leases = useAppStore((s) => s.leases);
  const properties = useAppStore((s) => s.properties);
  const units = useAppStore((s) => s.units);
  const tenants = useAppStore((s) => s.tenants);
  const applicants = useAppStore((s) => s.applicants);

  const [propertyFilter, setPropertyFilter] = useState('all');
  const [search, setSearch] = useState('');

  const draftLeases = useMemo(() => {
    return leases
      .filter((l) => l.status === 'Draft')
      .filter((l) => propertyFilter === 'all' || l.propertyId === propertyFilter)
      .filter((l) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        const prop = properties.find((p) => p.id === l.propertyId);
        const unit = units.find((u) => u.id === l.unitId);
        const participantNames = resolveLeaseParticipantNames(l, tenants, applicants).join(' ');
        return `${l.displayName} ${prop?.name ?? ''} ${unit?.label ?? ''} ${participantNames}`
          .toLowerCase()
          .includes(q);
      });
  }, [leases, properties, units, tenants, applicants, propertyFilter, search]);

  return (
    <div data-testid="leasing.draft-leases.page">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-normal tracking-[-0.01em] text-[#22292f]">
            Draft leases
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#5c6873]">
            Unsigned draft leases do not appear on the Rent Roll and do not alter unit occupancy
            until executed.
          </p>
        </div>

        <Button
          variant="primary"
          data-testid="leasing.draft-leases.action.add"
          onClick={() => navigate('/leasing/draft-leases/add?signature=unsigned')}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Add draft lease
        </Button>
      </div>

      {/* Filters bar */}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[4px] border border-[#dce1e6] bg-white p-3.5">
        <select
          aria-label="Filter draft leases by property"
          data-testid="leasing.draft-leases.filter.property"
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

        <div className="relative min-w-[220px] flex-1 max-w-[340px]">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#7a8793]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search draft leases..."
            data-testid="leasing.draft-leases.filter.search"
            className="h-[34px] w-full rounded-[3px] border border-[#cfd7de] bg-white pr-3 pl-8 text-[13px]"
          />
        </div>

        <div
          data-testid="leasing.draft-leases.match-count"
          className="ml-auto text-[12.5px] font-medium text-[#5c6873]"
        >
          {draftLeases.length} {draftLeases.length === 1 ? 'match' : 'matches'}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-[4px] border border-[#dce1e6] bg-white">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#dce1e6] bg-[#f7f9fa] text-[11px] font-semibold tracking-wider text-[#5c6873] uppercase">
              <th className="px-4 py-3">Lease / Unit</th>
              <th className="px-4 py-3">Tenants / Applicants</th>
              <th className="px-4 py-3">Term</th>
              <th className="px-4 py-3 text-right">Rent</th>
              <th className="px-4 py-3">eSignature status</th>
              <th className="px-4 py-3">Execution</th>
            </tr>
          </thead>
          <tbody>
            {draftLeases.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-[#6d7a86]">
                  <FileText className="mx-auto mb-2 h-8 w-8 text-[#b4bec8]" />
                  <div className="text-[14px] font-medium text-[#3d4852]">
                    No draft leases found
                  </div>
                  <p className="mt-1 text-[12.5px]">
                    Click <strong>Add draft lease</strong> to prepare an unsigned draft lease.
                  </p>
                </td>
              </tr>
            ) : (
              draftLeases.map((lease) => {
                const prop = properties.find((p) => p.id === lease.propertyId);
                const unit = units.find((u) => u.id === lease.unitId);
                const participantNames = resolveLeaseParticipantNames(lease, tenants, applicants);

                return (
                  <tr
                    key={lease.id}
                    data-testid={`leasing.draft-leases.row.${lease.id}`}
                    className="border-b border-[#eceff2] hover:bg-[#f7fafc]"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/rentals/leases/${lease.id}`}
                        className="font-medium text-[#2d72b8] hover:underline"
                      >
                        {prop?.name ?? 'Property'} - {unit?.label ?? lease.unitId}
                      </Link>
                      <div className="text-[11.5px] text-[#6d7a86]">{lease.leaseType}</div>
                    </td>
                    <td className="px-4 py-3 text-[#22292f]">
                      {participantNames.length > 0
                        ? participantNames.join(', ')
                        : lease.unlinkedDraftPartyLabel
                          ? `${lease.unlinkedDraftPartyLabel} (unlinked)`
                          : lease.displayName}
                    </td>
                    <td className="px-4 py-3 text-[#3d4852]">
                      {lease.startDate || lease.endDate
                        ? `${lease.startDate || 'Unknown'} – ${lease.endDate || 'Unknown'}`
                        : 'Unknown'}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-[#22292f]">
                      {lease.rentAmount !== null ? formatCurrency(lease.rentAmount) : 'Unknown'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        data-testid={`leasing.draft-leases.esign.${lease.id}`}
                        className="inline-block rounded-[3px] border border-[#dce1e6] bg-[#f4f6f8] px-2 py-0.5 text-[11.5px] font-medium text-[#4a5560]"
                      >
                        {lease.eSignatureStatus ?? 'Not sent'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        data-testid={`leasing.draft-leases.execution.${lease.id}`}
                        className="inline-block rounded-[3px] border border-[#f2d39c] bg-[#fff9ec] px-2 py-0.5 text-[11.5px] font-medium text-[#8a5d10]"
                      >
                        {lease.leaseExecutionStatus ?? 'Not executed'}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
