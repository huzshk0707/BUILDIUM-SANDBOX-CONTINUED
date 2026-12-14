import React, { useMemo, useState } from 'react';
import { Download, FileText, Search } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';
import { useAppStore } from '../../store/useAppStore';
import {
  buildDoubleEntryJournal,
  type AccountCategory,
} from '../../utils/doubleEntryLedger';
import { EXPENSE_ACCOUNTS } from '../../utils/accounting';
import { LEASE_ACCOUNTS } from '../../utils/ledger';
import { formatCurrency } from '../../utils/formatters';
import { exportFinancialReport } from '../../utils/reportExport';
import { resolveHeaderCompany } from '../../utils/pdfZipGenerator';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const CATEGORY_ORDER: AccountCategory[] = ['asset', 'liability', 'equity', 'income', 'expense'];

const CATEGORY_LABELS: Record<AccountCategory, string> = {
  asset: 'Assets',
  liability: 'Liabilities',
  equity: 'Equity',
  income: 'Income',
  expense: 'Expenses',
};

const NORMAL_BALANCE: Record<AccountCategory, 'Debit' | 'Credit'> = {
  asset: 'Debit',
  liability: 'Credit',
  equity: 'Credit',
  income: 'Credit',
  expense: 'Debit',
};

interface CoaRow {
  accountId: string;
  accountName: string;
  category: AccountCategory;
  normalBalance: 'Debit' | 'Credit';
  postingCount: number;
  balance: number;
}

export const ChartOfAccountsPage: React.FC = () => {
  const properties = useAppStore((s) => s.properties);
  const leases = useAppStore((s) => s.leases);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const bankDeposits = useAppStore((s) => s.bankDeposits);
  const reportSettings = useAppStore((s) => s.reportSettings);

  const [categoryFilter, setCategoryFilter] = useState<'all' | AccountCategory>('all');
  const [basis, setBasis] = useState<'Accrual' | 'Cash'>('Accrual');
  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const journalEntries = useMemo(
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

  const accountRows = useMemo<CoaRow[]>(() => {
    const map = new Map<string, CoaRow>();

    const ensureAccount = (
      accountId: string,
      accountName: string,
      category: AccountCategory
    ): CoaRow => {
      const existing = map.get(accountId);
      if (existing) return existing;
      const created: CoaRow = {
        accountId,
        accountName,
        category,
        normalBalance: NORMAL_BALANCE[category],
        postingCount: 0,
        balance: 0,
      };
      map.set(accountId, created);
      return created;
    };

    // Seed core sandbox chart accounts so standard accounts remain visible even at $0.00
    ensureAccount('asset-ar', 'Accounts Receivable', 'asset');
    ensureAccount('asset-undeposited-funds', 'Undeposited Funds', 'asset');
    ensureAccount('liab-ap', 'Accounts Payable', 'liability');
    ensureAccount('liab-sec-dep', 'Security Deposit Liability', 'liability');
    ensureAccount('eq-opening', 'Opening Balance Equity', 'equity');
    ensureAccount('eq-retained', 'Retained Earnings', 'equity');
    ensureAccount('eq-owner-contributions', 'Owner Contributions', 'equity');
    ensureAccount('eq-owner-distributions', 'Owner Distributions', 'equity');

    for (const leaseAcct of LEASE_ACCOUNTS) {
      ensureAccount(`inc-${leaseAcct.id}`, leaseAcct.name, 'income');
    }
    for (const expAcct of EXPENSE_ACCOUNTS) {
      ensureAccount(`exp-${expAcct.id}`, expAcct.name, 'expense');
    }

    for (const je of journalEntries) {
      if (je.basis !== 'Both' && je.basis !== basis) continue;
      if (propertyFilter === 'company') {
        if (je.scope !== 'company') continue;
      } else if (propertyFilter !== 'all') {
        if (je.scope !== 'property' || je.propertyId !== propertyFilter) continue;
      }

      for (const line of je.lines) {
        const acct = ensureAccount(line.accountId, line.accountName, line.category);
        const delta =
          line.category === 'asset' || line.category === 'expense'
            ? round2((line.debit || 0) - (line.credit || 0))
            : round2((line.credit || 0) - (line.debit || 0));
        acct.balance = round2(acct.balance + delta);
        acct.postingCount += 1;
      }
    }

    const q = searchQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter((row) => {
        if (categoryFilter !== 'all' && row.category !== categoryFilter) return false;
        if (q) {
          const hay = `${row.accountName} ${row.accountId} ${CATEGORY_LABELS[row.category]}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const catDiff = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
        if (catDiff !== 0) return catDiff;
        return a.accountName.localeCompare(b.accountName);
      });
  }, [journalEntries, basis, propertyFilter, categoryFilter, searchQuery]);

  const propertyLabel =
    propertyFilter === 'all'
      ? 'All properties & company'
      : propertyFilter === 'company'
        ? 'Company only'
        : properties.find((p) => p.id === propertyFilter)?.name ?? propertyFilter;

  const buildExportSpec = () => ({
    fileBaseName: `chart-of-accounts-${basis.toLowerCase()}`,
    reportName: `Chart of accounts (${basis} basis)`,
    companyHeader: resolveHeaderCompany(reportSettings),
    filters: [
      { label: 'Scope', value: propertyLabel },
      { label: 'Basis', value: basis },
      { label: 'Category', value: categoryFilter === 'all' ? 'All categories' : CATEGORY_LABELS[categoryFilter] },
    ],
    headers: ['Account Name', 'Account Key', 'Type', 'Normal Balance', 'Postings', 'Balance'],
    rows: accountRows.map((r) => [
      r.accountName,
      r.accountId,
      CATEGORY_LABELS[r.category],
      r.normalBalance,
      String(r.postingCount),
      r.balance.toFixed(2),
    ]),
    totalsRows: [
      ['Total accounts', String(accountRows.length), '', '', '', ''],
    ],
  });

  return (
    <div className="p-6" data-testid="accounting.chart-of-accounts.page">
      <PageHeader
        title="Chart of accounts"
        subtitle="Sandbox-only directory of active general ledger accounts grouped by account type with live balances."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[3px] border border-[#cde0ee] bg-[#eef6fc] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#1f5d87] uppercase">
              Sandbox-only
            </span>
            <Button
              variant="secondary"
              data-testid="accounting.chart-of-accounts.export-csv"
              onClick={() => void exportFinancialReport('csv', buildExportSpec())}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button
              variant="secondary"
              data-testid="accounting.chart-of-accounts.export-pdf"
              onClick={() => void exportFinancialReport('pdf-portrait', buildExportSpec())}
            >
              <FileText className="mr-1.5 h-3.5 w-3.5" />
              Export PDF
            </Button>
          </div>
        }
      />

      <section className="mb-5 rounded-[4px] border border-[#dce1e6] bg-white p-4 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label
              htmlFor="coa-category"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              ACCOUNT TYPE
            </label>
            <select
              id="coa-category"
              data-testid="accounting.chart-of-accounts.filter.category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | AccountCategory)}
              className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-[12.5px] text-[#22292f]"
            >
              <option value="all">All types</option>
              {CATEGORY_ORDER.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="coa-property"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              PROPERTY / SCOPE
            </label>
            <select
              id="coa-property"
              data-testid="accounting.chart-of-accounts.filter.property"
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

          <div>
            <label
              htmlFor="coa-basis"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              ACCOUNTING BASIS
            </label>
            <select
              id="coa-basis"
              data-testid="accounting.chart-of-accounts.filter.basis"
              value={basis}
              onChange={(e) => setBasis(e.target.value as 'Accrual' | 'Cash')}
              className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white px-2.5 text-[12.5px] text-[#22292f]"
            >
              <option value="Accrual">Accrual</option>
              <option value="Cash">Cash</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="coa-search"
              className="mb-1 block text-[10.5px] font-semibold tracking-wide text-[#5c6873] uppercase"
            >
              SEARCH ACCOUNTS
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a949e]" />
              <input
                id="coa-search"
                type="text"
                placeholder="Search account name..."
                data-testid="accounting.chart-of-accounts.filter.search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-[36px] w-full rounded-[3px] border border-[#cfd6dd] bg-white pr-2.5 pl-8 text-[12.5px] text-[#22292f]"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="overflow-x-auto">
          <table
            data-testid="accounting.chart-of-accounts.table"
            className="w-full border-collapse text-left text-[13px]"
          >
            <thead>
              <tr className="border-b border-[#dce1e6] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#46535f] uppercase">
                <th className="px-4 py-2.5">Account Name</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Normal Balance</th>
                <th className="px-4 py-2.5 text-right">Postings</th>
                <th className="px-4 py-2.5 text-right">Current Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1f4]">
              {accountRows.map((row) => (
                <tr key={row.accountId} className="hover:bg-[#f9fbfc]">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-[#22292f]">{row.accountName}</div>
                    <div className="font-mono text-[11px] text-[#8a949e]">{row.accountId}</div>
                  </td>
                  <td className="px-4 py-2.5 text-[#46535f]">{CATEGORY_LABELS[row.category]}</td>
                  <td className="px-4 py-2.5 text-[#5c6873]">{row.normalBalance}</td>
                  <td className="px-4 py-2.5 text-right text-[#46535f]">{row.postingCount}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-medium text-[#22292f]">
                    {formatCurrency(row.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
