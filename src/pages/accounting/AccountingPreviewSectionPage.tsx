import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { useAppStore } from '../../store/useAppStore';
import { formatCurrency } from '../../utils/formatters';
import { getBillRemainingBalance, isAuthoritativePostingBill } from '../../utils/billPayments';
import { computeLeaseChargeBalances } from '../../utils/arAllocation';
import {
  buildDoubleEntryJournal,
  computeBalanceSheetFromJournalEntries,
} from '../../utils/doubleEntryLedger';
import { formatSandboxToday } from '../../utils/accounting';

export type AccountingPreviewSurface =
  | 'financials'
  | 'recurring-transactions'
  | 'eft-approvals'
  | 'budgets'
  | 'company-financials'
  | '1099-tax-filings';

interface AccountingPreviewSectionPageProps {
  surface: AccountingPreviewSurface;
}

export const AccountingPreviewSectionPage: React.FC<AccountingPreviewSectionPageProps> = ({
  surface,
}) => {
  const properties = useAppStore((s) => s.properties);
  const leases = useAppStore((s) => s.leases);
  const bankAccounts = useAppStore((s) => s.bankAccounts);
  const bankTransactions = useAppStore((s) => s.bankTransactions);
  const bankDeposits = useAppStore((s) => s.bankDeposits);
  const vendorBills = useAppStore((s) => s.vendorBills);
  const vendors = useAppStore((s) => s.vendors);

  const summaryMetrics = useMemo(() => {
    const totalCash = bankAccounts.reduce((acc, acct) => {
      const txs = bankTransactions.filter((t) => t.bankAccountId === acct.id);
      const bal = txs.reduce((s, t) => s + (t.depositAmount ?? 0) - (t.paymentAmount ?? 0), 0);
      return acc + bal;
    }, 0);

    const unpaidBills = vendorBills.filter(
      (b) => isAuthoritativePostingBill(b) && getBillRemainingBalance(b) > 0.005
    );
    const totalAp = unpaidBills.reduce((s, b) => s + getBillRemainingBalance(b), 0);

    const totalAr = leases.reduce(
      (s, lease) => s + Math.max(0, computeLeaseChargeBalances(lease.ledgerEntries).netBalance),
      0
    );

    return {
      totalCash: Math.round(totalCash * 100) / 100,
      unpaidBillCount: unpaidBills.length,
      totalAp: Math.round(totalAp * 100) / 100,
      totalAr: Math.round(totalAr * 100) / 100,
    };
  }, [bankAccounts, bankTransactions, vendorBills, leases]);

  const companyBalanceSheet = useMemo(() => {
    if (surface !== 'company-financials') return null;
    const journal = buildDoubleEntryJournal({
      properties,
      leases,
      vendorBills,
      vendors,
      bankAccounts,
      bankTransactions,
      bankDeposits,
      includeSampleBaseline: true,
    });
    return computeBalanceSheetFromJournalEntries(journal, {
      propertyId: 'company',
      propertyLabel: 'Company',
      asOfDate: formatSandboxToday(),
      basis: 'Accrual',
    });
  }, [
    surface,
    properties,
    leases,
    vendorBills,
    vendors,
    bankAccounts,
    bankTransactions,
    bankDeposits,
  ]);

  const vendor1099Summary = useMemo(() => {
    if (surface !== '1099-tax-filings') return [];
    return vendors.map((v) => {
      const paidBills = vendorBills.filter(
        (b) => b.vendorId === v.id && isAuthoritativePostingBill(b)
      );
      const totalPaid = paidBills.reduce((sum, b) => {
        const rem = getBillRemainingBalance(b);
        return sum + Math.max(0, b.totalAmount - rem);
      }, 0);
      return {
        id: v.id,
        name: v.name,
        category: v.category ?? 'General vendor',
        billCount: paidBills.length,
        totalPaid: Math.round(totalPaid * 100) / 100,
      };
    });
  }, [surface, vendors, vendorBills]);

  if (surface === 'financials') {
    return (
      <div className="p-6" data-testid="accounting.financials.page">
        <PageHeader
          title="Financials"
          subtitle="Read-only accounting overview connecting live Banking, Bills, General Ledger, Chart of Accounts, and Financial Reports."
          actions={
            <span className="rounded-[3px] border border-[#cde0ee] bg-[#eef6fc] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#1f5d87] uppercase">
              Sandbox-only overview
            </span>
          }
        />

        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-4 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
            <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
              Total Bank Cash Balance
            </div>
            <div className="mt-1.5 text-[22px] font-semibold text-[#22292f]">
              {formatCurrency(summaryMetrics.totalCash)}
            </div>
            <Link
              to="/accounting/banking"
              className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#2974a6] hover:underline"
            >
              <span>Open Banking</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-4 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
            <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
              Open Accounts Payable ({summaryMetrics.unpaidBillCount} bills)
            </div>
            <div className="mt-1.5 text-[22px] font-semibold text-[#22292f]">
              {formatCurrency(summaryMetrics.totalAp)}
            </div>
            <Link
              to="/accounting/bills/unpaid"
              className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#2974a6] hover:underline"
            >
              <span>Open Unpaid Bills</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-4 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
            <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
              Open Accounts Receivable
            </div>
            <div className="mt-1.5 text-[22px] font-semibold text-[#22292f]">
              {formatCurrency(summaryMetrics.totalAr)}
            </div>
            <Link
              to="/reports/delinquent-tenants"
              className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#2974a6] hover:underline"
            >
              <span>Open Delinquent Tenants</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <section className="rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
          <h2 className="mb-3 text-[14px] font-semibold text-[#22292f]">
            Accounting workflows &amp; financial statements
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: 'General ledger (Sandbox-only)', to: '/accounting/general-ledger' },
              { label: 'Chart of accounts (Sandbox-only)', to: '/accounting/chart-of-accounts' },
              { label: 'Balance sheet', to: '/reports/balance-sheet' },
              { label: 'Income statement detailed', to: '/reports/income-statement-detailed' },
              { label: 'Cash flow statement consolidated', to: '/reports/cash-flow-statement-consolidated' },
              { label: 'Unpaid bills by vendor', to: '/reports/unpaid-bills-by-vendor' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between rounded-[4px] border border-[#e2e7ec] bg-[#fafbfc] px-3.5 py-2.5 text-[13px] font-medium text-[#2974a6] hover:border-[#2974a6] hover:bg-white"
              >
                <span>{item.label}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (surface === 'company-financials' && companyBalanceSheet) {
    return (
      <div className="p-6" data-testid="accounting.company-financials.page">
        <PageHeader
          title="Company financials"
          subtitle="Sandbox-only read-only company-scoped double-entry balance summary (isolated from property trust ledgers)."
          actions={
            <span className="rounded-[3px] border border-[#cde0ee] bg-[#eef6fc] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#1f5d87] uppercase">
              Sandbox-only · Read-only
            </span>
          }
        />

        <div className="mb-4 flex items-start gap-2.5 rounded-[4px] border border-[#cde0ee] bg-[#f4f9fd] p-3.5 text-[12.5px] text-[#224e6e]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Company-level journal entries are tracked separately from property-level trust accounts.
            Status as of {companyBalanceSheet.asOfDate}:{' '}
            <strong>{companyBalanceSheet.isBalanced ? 'Balanced' : 'Out of balance'}</strong> (
            {companyBalanceSheet.journalEntryCount} company-scoped journal entries).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-4">
            <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
              Company Assets
            </div>
            <div className="mt-1 text-[20px] font-semibold text-[#22292f]">
              {formatCurrency(companyBalanceSheet.totalAssets)}
            </div>
          </div>
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-4">
            <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
              Company Liabilities
            </div>
            <div className="mt-1 text-[20px] font-semibold text-[#22292f]">
              {formatCurrency(companyBalanceSheet.totalLiabilities)}
            </div>
          </div>
          <div className="rounded-[4px] border border-[#dce1e6] bg-white p-4">
            <div className="text-[11px] font-semibold tracking-wide text-[#5c6873] uppercase">
              Company Equity
            </div>
            <div className="mt-1 text-[20px] font-semibold text-[#22292f]">
              {formatCurrency(companyBalanceSheet.totalEquity)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (surface === '1099-tax-filings') {
    return (
      <div className="p-6" data-testid="accounting.1099-tax-filings.page">
        <PageHeader
          title="1099 tax filings"
          subtitle="Training preview of vendor payment totals. IRS 1099 generation and electronic filing are disabled in this local sandbox."
          actions={
            <span className="rounded-[3px] border border-[#f0d9b5] bg-[#fff8eb] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#8c520d] uppercase">
              Offline boundary · No tax filing
            </span>
          }
        />

        <div className="mb-5 flex items-start gap-2.5 rounded-[4px] border border-[#f0d9b5] bg-[#fff8eb] p-3.5 text-[12.5px] text-[#7a4b12]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            No tax identification numbers (TIN/SSN/EIN) are collected and no 1099-NEC/1099-MISC forms
            are transmitted externally. The table below summarizes recorded sandbox vendor bill
            payments for training reference only.
          </p>
        </div>

        <section className="overflow-hidden rounded-[4px] border border-[#dce1e6] bg-white shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#dce1e6] bg-[#f4f6f8] text-[10.5px] font-semibold tracking-wider text-[#46535f] uppercase">
                <th className="px-4 py-2.5">Vendor</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5 text-right">Recorded Bills</th>
                <th className="px-4 py-2.5 text-right">Paid Amount (Sandbox)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1f4]">
              {vendor1099Summary.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2.5 font-medium text-[#22292f]">{row.name}</td>
                  <td className="px-4 py-2.5 text-[#5c6873]">{row.category}</td>
                  <td className="px-4 py-2.5 text-right text-[#46535f]">{row.billCount}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-medium text-[#22292f]">
                    {formatCurrency(row.totalPaid)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    );
  }

  const copyMap: Record<
    Exclude<AccountingPreviewSurface, 'financials' | 'company-financials' | '1099-tax-filings'>,
    {
      title: string;
      badge: string;
      summary: string;
      guidance: string;
      links: Array<{ label: string; to: string }>;
    }
  > = {
    'recurring-transactions': {
      title: 'Recurring transactions',
      badge: 'Preview boundary',
      summary:
        'Automated recurring charge and bill schedules were not verified in the Buildium trial screenshot corpus and are intentionally kept non-transactional in this simulator.',
      guidance:
        'To practice entering tenant rent charges or vendor bills, use the verified Lease Ledger and Bills workflows directly.',
      links: [
        { label: 'Go to Rent roll', to: '/rentals/rent-roll' },
        { label: 'Go to Unpaid bills', to: '/accounting/bills/unpaid' },
      ],
    },
    'eft-approvals': {
      title: 'EFT approvals',
      badge: 'Offline boundary',
      summary:
        'Live ACH/EFT bank disbursement approvals and electronic payment networks are disabled in this independent training sandbox.',
      guidance:
        'Practice check-based vendor disbursement workflows in Pay bills by check and verify bank clearing in Banking.',
      links: [
        { label: 'Go to Pay bills by check', to: '/accounting/bills/pay-by-check' },
        { label: 'Go to Banking', to: '/accounting/banking' },
      ],
    },
    budgets: {
      title: 'Budgets',
      badge: 'Preview boundary',
      summary:
        'Property budget authoring and budget-vs-actual worksheets were not captured in the verified Buildium trial corpus and remain preview-only.',
      guidance:
        'Inspect live actuals by property or unit using the verified Income Statement and Cash Flow reports.',
      links: [
        { label: 'Open Income statement detailed', to: '/reports/income-statement-detailed' },
        { label: 'Open Income statement by unit', to: '/reports/income-statement-by-unit' },
      ],
    },
  };

  const fallbackSurface: 'recurring-transactions' | 'eft-approvals' | 'budgets' =
    surface === 'recurring-transactions' || surface === 'eft-approvals' || surface === 'budgets'
      ? surface
      : 'budgets';
  const info = copyMap[fallbackSurface];

  return (
    <div className="p-6" data-testid={`accounting.${surface}.page`}>
      <PageHeader
        title={info.title}
        subtitle="Honest local simulator boundary — no unverified or live external accounting mutation is fabricated."
        actions={
          <span className="rounded-[3px] border border-[#dce1e6] bg-[#f4f6f8] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#46535f] uppercase">
            {info.badge}
          </span>
        }
      />

      <section className="max-w-[780px] rounded-[4px] border border-[#dce1e6] bg-white p-5 shadow-[0_1px_3px_rgba(16,38,56,0.06)]">
        <div className="mb-3 flex items-start gap-2.5 text-[13px] text-[#22292f]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
          <p>{info.summary}</p>
        </div>
        <p className="mb-4 pl-6 text-[12.5px] text-[#5c6873]">{info.guidance}</p>
        <div className="flex flex-wrap items-center gap-3 pl-6">
          {info.links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="inline-flex items-center gap-1 rounded-[3px] border border-[#cfd6dd] bg-[#fafbfc] px-3 py-1.5 text-[12.5px] font-medium text-[#2974a6] hover:border-[#2974a6] hover:bg-white"
            >
              <span>{link.label}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
