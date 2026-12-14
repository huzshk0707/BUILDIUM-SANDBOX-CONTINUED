import React, { useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, Download, FileText, Search } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { useAppStore } from '../../store/useAppStore';
import {
  buildDoubleEntryJournal,
  validateJournalEntries,
  type AccountCategory,
} from '../../utils/doubleEntryLedger';
import { parseUsDate } from '../../utils/ledger';
import { formatCurrency } from '../../utils/formatters';
import { exportFinancialReport } from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const CATEGORY_LABELS: Record<AccountCategory, string> = {
  asset: 'Asset',
  liability: 'Liability',
  equity: 'Equity',
  income: 'Income',
  expense: 'Expense',
};

export const GeneralLedgerPage: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const leases = useAppStore((s) => s.leases);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const bankDeposits = useAppStore((s) => s.bankDeposits);
  const reportSettings = useAppStore((s) => s.reportSettings);

  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [basis, setBasis] = useState<'Accrual' | 'Cash'>('Accrual');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const allJournalEntries = useMemo(
    () =>
      buildDoubleEntryJournal({
        properties,
        leases,
        vendorBills,
        vendors,
        bankAccounts,
        bankTransactions,
        bankDeposits,
        includeSampleBaseline: true,
      }),
    [properties, leases, vendorBills, vendors, bankAccounts, bankTransactions, bankDeposits]
  );

  const accountOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const je of allJournalEntries) {
      for (const line of je.lines) {
        if (!map.has(line.accountId)) {
          map.set(line.accountId, line.accountName);
        }
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allJournalEntries]);

  const filteredEntries = useMemo(() => {
    const fromMs = fromDate.trim() ? parseUsDate(fromDate.trim()) : 0;
    const toMs = toDate.trim() ? parseUsDate(toDate.trim()) : 0;
    const q = searchQuery.trim().toLowerCase();

    return allJournalEntries
      .filter((je) => {
        if (je.basis !== 'Both' && je.basis !== basis) return false;
        if (propertyFilter === 'company') {
          if (je.scope !== 'company') return false;
        } else if (propertyFilter !== 'all') {
          if (je.scope !== 'property' || je.propertyId !== propertyFilter) return false;
        }
        const jeMs = parseUsDate(je.date);
        if (fromMs && (!jeMs || jeMs < fromMs)) return false;
        if (toMs && (!jeMs || jeMs > toMs)) return false;
        if (accountFilter !== 'all' && !je.lines.some((l) => l.accountId === accountFilter)) {
          return false;
        }
        if (q) {
          const hay = [
            je.id,
            je.date,
            je.memo,
            je.source,
            ...je.lines.map((l) => l.accountName),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => parseUsDate(a.date) - parseUsDate(b.date) || a.id.localeCompare(b.id));
  }, [allJournalEntries, basis, propertyFilter, fromDate, toDate, accountFilter, searchQuery]);

  const validationIssues = useMemo(
    () => validateJournalEntries(filteredEntries),
    [filteredEntries]
  );

  const flatRows = useMemo(() => {
    const propMap = new Map(properties.map((p) => [p.id, p.name]));
    const rows: Array<{
      key: string;
      entryId: string;
      date: string;
      propertyLabel: string;
      accountId: string;
      accountName: string;
      category: AccountCategory;
      memo: string;
      source: string;
      debit: number;
      credit: number;
    }> = [];

    for (const je of filteredEntries) {
      const propLabel =
        je.scope === 'company'
          ? 'Company'
          : propMap.get(je.propertyId) ?? je.propertyId;
      je.lines.forEach((line, idx) => {
        if (accountFilter !== 'all' && line.accountId !== accountFilter) return;
        rows.push({
          key: `${je.id}-${idx}`,
          entryId: je.id,
          date: je.date,
          propertyLabel: propLabel,
          accountId: line.accountId,
          accountName: line.accountName,
          category: line.category,
          memo: je.memo,
          source: je.source,
          debit: round2(line.debit || 0),
          credit: round2(line.credit || 0),
        });
      });
    }
    return rows;
  }, [filteredEntries, properties, accountFilter]);

  const totals = useMemo(() => {
    const totalDebits = round2(flatRows.reduce((sum, r) => sum + r.debit, 0));
    const totalCredits = round2(flatRows.reduce((sum, r) => sum + r.credit, 0));
    return {
      totalDebits,
      totalCredits,
      difference: round2(totalDebits - totalCredits),
    };
  }, [flatRows]);

  const isBalanced =
    accountFilter === 'all'
      ? Math.abs(totals.difference) < 0.005 && validationIssues.length === 0
      : validationIssues.length === 0;

  const propertyLabel =
    propertyFilter === 'all'
      ? 'All properties & company'
      : propertyFilter === 'company'
        ? 'Company only'
        : properties.find((p) => p.id === propertyFilter)?.name ?? propertyFilter;

  const accountLabel =
    accountFilter === 'all'
      ? 'All accounts'
      : accountOptions.find((a) => a.id === accountFilter)?.name ?? accountFilter;

  const buildExportSpec = () => ({
    fileBaseName: `general-ledger-${basis.toLowerCase()}`,
    reportName: `General ledger (${basis} basis)`,
    companyHeader: resolveHeaderCompany(reportSettings),
    filters: [
      { label: 'Scope', value: propertyLabel },
      { label: 'Accounting Basis', value: basis },
      { label: 'Account', value: accountLabel },
      { label: 'Date Range', value: `${fromDate || 'Beginning'} to ${toDate || 'Current'}` },
    ],
    headers: ['Date', 'Entry ID', 'Property / Scope', 'Account', 'Category', 'Memo', 'Debit', 'Credit'],
    rows: flatRows.map((r) => [
      r.date,
      r.entryId,
      r.propertyLabel,
      r.accountName,
      CATEGORY_LABELS[r.category],
      r.memo,
      r.debit > 0 ? r.debit.toFixed(2) : '',
      r.credit > 0 ? r.credit.toFixed(2) : '',
    ]),
    totalsRows: [
      [
        'Totals',
        `${filteredEntries.length} journal entries`,
        '',
        '',
        '',
        '',
        totals.totalDebits.toFixed(2),
        totals.totalCredits.toFixed(2),
      ],
    ],
  });

  return (
    <div className="p-6" data-testid="accounting.general-ledger.page">
      <PageHeader
        title="General ledger"
        subtitle="Sandbox-only double-entry journal register backed by live sandbox transactions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[3px] border border-[#cde0ee] bg-[#eef6fc] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#1f5d87] uppercase">
              Sandbox-only
            </span>
            <Button
              variant="secondary"
              data-testid="accounting.general-ledger.export-csv"
              onClick={() => void exportFinancialReport('csv', buildExportSpec())}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button
              variant="secondary"
              data-testid="accounting.general-ledger.export-pdf"
              onClick={() => void exportFinancialReport('pdf-landscape', buildExportSpec())}
            >
              <FileText className="mr-1.5 h-3.5 w-3.5" />
              Export PDF
            </Button>
          </div>
        }
      />

      {/* Filter Bar */}
      <section className="mb-5 rounded-[4px] border border-[#dce1e6] bg-white p-4 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label
              htmlFor="gl-property"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              PROPERTY / SCOPE
            </label>
            <select
              id="gl-property"
              data-testid="accounting.general-ledger.filter.property"
              value={propertyFilter}
              onChange={(e) => setPropertyFilter(e.target.value)}
              className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-[12.5px] text-[#22292f]"
            >
              <option value="all">All properties &amp; company</option>
              <option value="company">Company only</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="gl-basis"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              ACCOUNTING BASIS
            </label>
            <select
              id="gl-basis"
              data-testid="accounting.general-ledger.filter.basis"
              value={basis}
              onChange={(e) => setBasis(e.target.value as 'Accrual' | 'Cash')}
              className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-[12.5px] text-[#22292f]"
            >
              <option value="Accrual">Accrual</option>
              <option value="Cash">Cash</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="gl-account"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              GL ACCOUNT
            </label>
            <select
              id="gl-account"
              data-testid="accounting.general-ledger.filter.account"
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-[12.5px] text-[#22292f]"
            >
              <option value="all">All accounts</option>
              {accountOptions.map((acct) => (
                <option key={acct.id} value={acct.id}>
                  {acct.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1">
            <label
              htmlFor="gl-from"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              FROM
            </label>
            <input
              id="gl-from"
              type="text"
              placeholder="MM/DD/YY"
              data-testid="accounting.general-ledger.filter.from"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2 text-[12px] text-[#22292f]"
            />
          </div>

          <div className="md:col-span-1">
            <label
              htmlFor="gl-to"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              TO
            </label>
            <input
              id="gl-to"
              type="text"
              placeholder="MM/DD/YY"
              data-testid="accounting.general-ledger.filter.to"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2 text-[12px] text-[#22292f]"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="gl-search"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              SEARCH MEMO / ENTRY
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a949e]" />
              <input
                id="gl-search"
                type="text"
                placeholder="Filter text..."
                data-testid="accounting.general-ledger.filter.search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white pr-2.5 pl-8 text-[12.5px] text-[#22292f]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Summary Bar */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div className="rounded-[4px] border border-[#dce1e6] bg-white px-4 py-3">
          <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
            Journal entries
          </div>
          <div
            data-testid="accounting.general-ledger.summary.entries"
            className="mt-1 text-[18px] font-semibold text-[#22292f]"
          >
            {filteredEntries.length}
          </div>
        </div>
        <div className="rounded-[4px] border border-[#dce1e6] bg-white px-4 py-3">
          <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
            Total debits
          </div>
          <div
            data-testid="accounting.general-ledger.summary.debits"
            className="mt-1 text-[18px] font-semibold text-[#22292f]"
          >
            {formatCurrency(totals.totalDebits)}
          </div>
        </div>
        <div className="rounded-[4px] border border-[#dce1e6] bg-white px-4 py-3">
          <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
            Total credits
          </div>
          <div
            data-testid="accounting.general-ledger.summary.credits"
            className="mt-1 text-[18px] font-semibold text-[#22292f]"
          >
            {formatCurrency(totals.totalCredits)}
          </div>
        </div>
        <div className="rounded-[4px] border border-[#dce1e6] bg-white px-4 py-3">
          <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
            Double-entry integrity
          </div>
          <div
            data-testid="accounting.general-ledger.summary.balance-status"
            className={`mt-1 flex items-center gap-1.5 text-[14px] font-semibold ${
              isBalanced ? 'text-[#2c6e3b]' : 'text-[#b42318]'
            }`}
          >
            {isBalanced ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                <span>Balanced</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4" />
                <span>Out of balance ({formatCurrency(totals.difference)})</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Ledger Table */}
      <section className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="overflow-x-auto">
          <table
            data-testid="accounting.general-ledger.table"
            className="w-full border-collapse text-left text-[12.5px]"
          >
            <thead>
              <tr className="border-b border-[#dce1e6] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#46535f] uppercase">
                <th className="px-3.5 py-2.5">Date</th>
                <th className="px-3.5 py-2.5">Property / Scope</th>
                <th className="px-3.5 py-2.5">Account</th>
                <th className="px-3.5 py-2.5">Category</th>
                <th className="px-3.5 py-2.5">Memo</th>
                <th className="px-3.5 py-2.5 text-right">Debit</th>
                <th className="px-3.5 py-2.5 text-right">Credit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1f4]">
              {flatRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#6d7a87]">
                    No general ledger postings match the selected filters.
                  </td>
                </tr>
              ) : (
                flatRows.map((row) => (
                  <tr key={row.key} className="hover:bg-[#f9fbfc]">
                    <td className="px-3.5 py-2 whitespace-nowrap text-[#22292f]">{row.date}</td>
                    <td className="px-3.5 py-2 text-[#46535f]">{row.propertyLabel}</td>
                    <td className="px-3.5 py-2 font-medium text-[#22292f]">{row.accountName}</td>
                    <td className="px-3.5 py-2 text-[#5c6873]">{CATEGORY_LABELS[row.category]}</td>
                    <td className="px-3.5 py-2 text-[#46535f]">{row.memo}</td>
                    <td className="px-3.5 py-2 text-right font-mono text-[#22292f]">
                      {row.debit > 0 ? formatCurrency(row.debit) : ''}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono text-[#22292f]">
                      {row.credit > 0 ? formatCurrency(row.credit) : ''}
                    </td>
                  </tr>
                ))
              )}
              {flatRows.length > 0 && (
                <tr className="border-t-2 border-[#cfd6dd] bg-[#f4f6f8] font-semibold text-[#22292f]">
                  <td colSpan={5} className="px-3.5 py-2.5 text-right">
                    Totals ({flatRows.length} posting lines)
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono">
                    {formatCurrency(totals.totalDebits)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono">
                    {formatCurrency(totals.totalCredits)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
