import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CreditCard,
  Database,
  Download,
  HelpCircle,
  Info,
  Shield,
  Sliders,
  Upload,
  UserCheck,
  Users,
  Workflow,
} from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { StatusBadge } from '../../components/primitives/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import { DATASET_PROVENANCE } from '../../utils/portfolioDatasetImporter';

export type SettingsSurface =
  | 'application-settings'
  | 'custom-fields'
  | 'workflows'
  | 'users'
  | 'user-roles'
  | 'account-and-billing'
  | 'add-on-services'
  | 'import-data'
  | 'export-data'
  | 'account-my-settings'
  | 'account-sign-out'
  | 'help-support';

interface SettingsSectionPageProps {
  surface: SettingsSurface;
  customTitle?: string;
}

const ADD_ON_CATALOG = [
  {
    id: 'addon-epay',
    name: 'ePay (Online Payments)',
    category: 'Payments',
    status: 'Disabled offline',
    description:
      'ACH and credit card rent collection via external payment processors is disabled in this offline training sandbox.',
  },
  {
    id: 'addon-screening',
    name: 'Tenant Screening',
    category: 'Leasing',
    status: 'Disabled offline',
    description:
      'External credit, criminal, and eviction screening pulls are disabled. Use manual application acknowledgement in Leasing.',
  },
  {
    id: 'addon-esignature',
    name: 'eSignature (Powered by Dropbox Sign)',
    category: 'Leasing & Files',
    status: 'Read-only preview',
    description:
      'Outbound signature requests and Dropbox Sign envelope creation are disabled offline. Review Settings and Templates in Files > eSignature documents.',
  },
  {
    id: 'addon-analytics',
    name: 'Analytics Hub',
    category: 'Reporting',
    status: 'Upgrade preview',
    description:
      'External Analytics Hub subscription upgrades are disabled in this independent training simulator.',
  },
  {
    id: 'addon-1099',
    name: '1099 e-Filing & Property Inspections',
    category: 'Compliance & Maintenance',
    status: 'Disabled offline',
    description:
      'External tax e-filing, paid add-on subscriptions, and third-party inspection integrations are offline-only training boundaries.',
  },
];

export const SettingsSectionPage: React.FC<SettingsSectionPageProps> = ({
  surface,
  customTitle,
}) => {
  const activeEnvironmentId = useAppStore((s) => s.activeEnvironmentId);
  const staffMembers = useAppStore((s) => s.staffMembers);
  const staffRoles = useAppStore((s) => s.staffRoles);
  const configurationObservations = useAppStore((s) => s.configurationObservations);
  const paymentCouponFixtures = useAppStore((s) => s.paymentCouponFixtures);
  const portalRole = useAppStore((s) => s.portalRole);
  const setPortalRole = useAppStore((s) => s.setPortalRole);

  if (surface === 'application-settings') {
    return (
      <div className="p-6" data-testid="settings.application-settings.page">
        <PageHeader title="Application settings" />

        <div className="mb-4 flex items-start gap-2.5 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-4 py-3 text-[12.5px] text-[#355269]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
          <div>
            Local training sandbox configuration summary. External integrations, live email
            domains, payment gateways, and subscription settings remain offline.
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-[4px] border border-[#dce1e5] bg-white p-5">
            <div className="mb-3 flex items-center gap-2 text-[14px] font-bold text-[#22292f]">
              <Sliders className="h-4 w-4 text-[#2974a6]" />
              Sandbox modules & preferences
            </div>
            <ul className="space-y-2.5 text-[12.5px] text-[#45505a]">
              <li className="flex items-center justify-between border-b border-[#f0f3f6] pb-2">
                <span>Report settings (accounting basis & display defaults)</span>
                <Link
                  to="/reports/settings"
                  className="font-medium text-[#2974a6] hover:underline"
                >
                  Open Report settings
                </Link>
              </li>
              <li className="flex items-center justify-between border-b border-[#f0f3f6] pb-2">
                <span>Users & imported identity alias observations</span>
                <Link to="/settings/users" className="font-medium text-[#2974a6] hover:underline">
                  Open Users
                </Link>
              </li>
              <li className="flex items-center justify-between border-b border-[#f0f3f6] pb-2">
                <span>User roles ({staffRoles.length} tracked)</span>
                <Link
                  to="/settings/user-roles"
                  className="font-medium text-[#2974a6] hover:underline"
                >
                  Open User roles
                </Link>
              </li>
              <li className="flex items-center justify-between">
                <span>eSignature settings (read-only)</span>
                <Link
                  to="/files/esignature-documents?tab=settings"
                  className="font-medium text-[#2974a6] hover:underline"
                >
                  Open eSignature settings
                </Link>
              </li>
            </ul>
          </div>

          <div
            className="rounded-[4px] border border-[#dce1e5] bg-white p-5"
            data-testid="settings.configuration-observations"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14px] font-bold text-[#22292f]">
                <Database className="h-4 w-4 text-[#2974a6]" />
                Observed configuration settings ({configurationObservations.length})
              </div>
              <StatusBadge variant="neutral">Read-only</StatusBadge>
            </div>

            {configurationObservations.length === 0 ? (
              <p className="text-[12.5px] text-[#6d7a87]">
                No imported configuration observations are loaded in the{' '}
                <strong>{activeEnvironmentId}</strong> environment. Switch to{' '}
                <strong>Portfolio 2026</strong> to inspect the 4 snapshot observations from{' '}
                <code>configuration-observations.csv</code>.
              </p>
            ) : (
              <div className="space-y-2.5">
                {configurationObservations.map((obs) => (
                  <div
                    key={obs.id}
                    data-testid={`settings.config-obs.${obs.id}`}
                    className="rounded-[3px] border border-[#e6eaee] bg-[#fafbfc] p-3 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#22292f]">{obs.area}</span>
                      <span className="rounded bg-[#eef3f7] px-2 py-0.5 text-[11px] font-medium text-[#355269]">
                        {obs.status}
                      </span>
                    </div>
                    {obs.observedDetail && (
                      <p className="mt-1 text-[#5c6873]">{obs.observedDetail}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (surface === 'users') {
    const verifiedActiveStaff = staffMembers.filter((s) => !s.isImportedAlias && s.isActive);
    const importedAliasObservations = staffMembers.filter((s) => s.isImportedAlias);

    return (
      <div className="p-6" data-testid="settings.users.page">
        <PageHeader title="Users" />

        <div className="mb-4 flex items-start gap-2.5 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-4 py-3 text-[12.5px] text-[#355269]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
          <div>
            Verified fictional training staff accounts are separated from imported alias
            observations. Creating real user logins, inviting users by email, or altering
            permissions is disabled in this offline training sandbox.
          </div>
        </div>

        {/* Verified Fictional Training Staff */}
        <div className="mb-5 overflow-hidden rounded-[4px] border border-[#dce1e5] bg-white">
          <div className="flex items-center justify-between border-b border-[#e4e8ec] bg-[#f7f9fa] px-4 py-3">
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#22292f]">
              <UserCheck className="h-4 w-4 text-[#2d7a3f]" />
              Eligible fictional training staff ({verifiedActiveStaff.length})
            </div>
            <StatusBadge variant="success">Task-assignable</StatusBadge>
          </div>
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#e4e8ec] text-[11px] font-bold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f4]">
              {verifiedActiveStaff.map((member) => (
                <tr key={member.id} data-testid={`settings.users.verified.${member.id}`}>
                  <td className="px-4 py-2.5 font-medium text-[#22292f]">{member.name}</td>
                  <td className="px-4 py-2.5 text-[#45505a]">{member.role || 'Staff'}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge variant="success">Active</StatusBadge>
                  </td>
                  <td className="px-4 py-2.5 text-[#5c6873]">Fictional training account</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Imported Staff Identity Alias Observations */}
        <div
          className="overflow-hidden rounded-[4px] border border-[#dce1e5] bg-white"
          data-testid="settings.users.aliases"
        >
          <div className="flex items-center justify-between border-b border-[#e4e8ec] bg-[#fffaf0] px-4 py-3">
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#6e4c13]">
              <AlertTriangle className="h-4 w-4 text-[#b37412]" />
              Imported staff identity alias observations ({importedAliasObservations.length})
            </div>
            <StatusBadge variant="warning">Read-only · Not verified active users</StatusBadge>
          </div>
          {importedAliasObservations.length === 0 ? (
            <div className="p-4 text-[12.5px] text-[#6d7a87]">
              No imported alias observations in the current environment. Switch to{' '}
              <strong>Portfolio 2026</strong> to review <code>staff-identity-aliases.csv</code>.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#e4e8ec] text-[11px] font-bold tracking-wider text-[#5c6873] uppercase">
                  <th className="px-4 py-2.5">Observed Alias</th>
                  <th className="px-4 py-2.5">Role Observation</th>
                  <th className="px-4 py-2.5">Operational Eligibility</th>
                  <th className="px-4 py-2.5">Verification Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f4]">
                {importedAliasObservations.map((alias) => (
                  <tr key={alias.id} data-testid={`settings.users.alias.${alias.id}`}>
                    <td className="px-4 py-2.5 font-medium text-[#22292f]">{alias.name}</td>
                    <td className="px-4 py-2.5 text-[#5c6873]">
                      {alias.role || 'Unknown (alias observation)'}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge variant="neutral">Not assignable (alias observation)</StatusBadge>
                    </td>
                    <td className="px-4 py-2.5 text-[12px] text-[#5c6873]">
                      {alias.verificationStatus ?? 'alias-observation'} — permissions unknown
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  if (surface === 'user-roles') {
    return (
      <div className="p-6" data-testid="settings.user-roles.page">
        <PageHeader title="User roles" />

        <div className="mb-4 flex items-start gap-2.5 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-4 py-3 text-[12.5px] text-[#355269]">
          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
          <div>
            Read-only user role inventory. Role editing and custom permission matrices are
            disabled offline. Imported roles with unobserved permission details display{' '}
            <strong>Unknown (not observed in snapshot)</strong> rather than invented permissions.
          </div>
        </div>

        <div className="overflow-hidden rounded-[4px] border border-[#dce1e5] bg-white">
          <table
            className="w-full border-collapse text-left text-[12.5px]"
            data-testid="settings.user-roles.table"
          >
            <thead>
              <tr className="border-b border-[#e4e8ec] bg-[#f7f9fa] text-[11px] font-bold tracking-wider text-[#5c6873] uppercase">
                <th className="px-4 py-2.5">Role Name</th>
                <th className="px-4 py-2.5">Displayed Users</th>
                <th className="px-4 py-2.5">Permission Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f4]">
              {staffRoles.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-[#6d7a87]">
                    No role observations loaded in this environment. Switch to{' '}
                    <strong>Portfolio 2026</strong> to inspect all 10 roles from{' '}
                    <code>staff-roles.csv</code>.
                  </td>
                </tr>
              ) : (
                staffRoles.map((role) => (
                  <tr key={role.id} data-testid={`settings.user-roles.row.${role.id}`}>
                    <td className="px-4 py-2.5 font-medium text-[#22292f]">{role.name}</td>
                    <td className="px-4 py-2.5 text-[#45505a]">{role.displayedUsers ?? 0}</td>
                    <td className="px-4 py-2.5 text-[#5c6873]">
                      {role.permissionSummaryUnknown ? (
                        <span className="italic text-[#6d7a87]">
                          Unknown (not observed in snapshot)
                        </span>
                      ) : (
                        role.permissionSummary || '—'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (surface === 'add-on-services') {
    return (
      <div className="p-6" data-testid="settings.add-on-services.page">
        <PageHeader title="Add-on services" />

        <div className="mb-4 flex items-start gap-2.5 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-4 py-3 text-[12.5px] text-[#355269]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
          <div>
            Read-only add-on services catalog. Paid subscriptions, third-party integrations, ePay,
            screening pulls, and Dropbox Sign account upgrades are disabled in this offline
            training simulator.
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ADD_ON_CATALOG.map((item) => (
            <div
              key={item.id}
              data-testid={`settings.add-on.${item.id}`}
              className="rounded-[4px] border border-[#dce1e5] bg-white p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold tracking-wider text-[#6d7a87] uppercase">
                    {item.category}
                  </div>
                  <h3 className="mt-0.5 text-[14.5px] font-semibold text-[#22292f]">
                    {item.name}
                  </h3>
                </div>
                <StatusBadge variant="neutral">{item.status}</StatusBadge>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#5c6873]">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (surface === 'account-and-billing') {
    const trialObs = configurationObservations.find(
      (c) =>
        c.area.toLowerCase().includes('trial') ||
        c.observedDetail.toLowerCase().includes('trial')
    );

    return (
      <div className="p-6" data-testid="settings.account-and-billing.page">
        <PageHeader title="Account and billing" />

        <div className="rounded-[4px] border border-[#dce1e5] bg-white p-5">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#22292f]">
            <CreditCard className="h-4 w-4 text-[#2974a6]" />
            Subscription & billing boundary
          </div>
          <p className="mt-2 text-[12.5px] text-[#45505a]">
            Subscription purchases, payment methods, and billing plan upgrades are disabled in
            this independent offline Buildium training sandbox. No real payment or trial charge
            can occur here.
          </p>

          {trialObs && (
            <div className="mt-3 rounded-[3px] border border-[#e6eaee] bg-[#fafbfc] p-3 text-[12px] text-[#45505a]">
              <strong>Snapshot observation:</strong> {trialObs.area} — {trialObs.status} (
              {trialObs.observedDetail})
            </div>
          )}

          <div className="mt-4">
            <Link
              to="/billing"
              className="inline-flex items-center rounded-[3px] border border-[#cfd5da] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#2974a6] hover:bg-[#f4f6f8]"
            >
              View local billing overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (surface === 'import-data' || surface === 'export-data') {
    const isImport = surface === 'import-data';
    const isPortfolioEnv = activeEnvironmentId === 'portfolio-2026-12';
    const unlinkedCoupons = paymentCouponFixtures.filter(
      (c) => !c.propertyId || !c.unitId || !c.leaseId
    ).length;

    return (
      <div className="p-6" data-testid={`settings.${surface}.page`}>
        <PageHeader title={isImport ? 'Import data' : 'Export data'} />

        <div className="mb-4 flex items-start gap-2.5 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-4 py-3 text-[12.5px] text-[#355269]">
          {isImport ? (
            <Upload className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
          ) : (
            <Download className="mt-0.5 h-4 w-4 shrink-0 text-[#2974a6]" />
          )}
          <div>
            {isImport
              ? 'Bulk CSV ingestion from external files is disabled in the UI. Pre-verified Portfolio 2026 training tables are loaded cleanly via the Environment Switcher.'
              : 'External bulk account export is disabled offline. Individual report PDFs and uploaded files can still be downloaded locally from Reports and Files.'}
          </div>
        </div>

        <div className="rounded-[4px] border border-[#dce1e5] bg-white p-5 text-[12.5px] text-[#45505a]">
          <div className="mb-3 flex items-center gap-2 text-[14px] font-bold text-[#22292f]">
            <Building2 className="h-4 w-4 text-[#2974a6]" />
            Dataset provenance & observation summary ({activeEnvironmentId})
          </div>

          {isPortfolioEnv ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded border border-[#e6eaee] bg-[#fafbfc] p-3">
                <div className="text-[11px] font-bold text-[#6d7a87] uppercase">Tables & Rows</div>
                <div className="mt-1 text-[16px] font-bold text-[#22292f]">
                  {DATASET_PROVENANCE.expectedTableCount} tables ·{' '}
                  {DATASET_PROVENANCE.expectedRowCount.toLocaleString()} rows
                </div>
              </div>
              <div className="rounded border border-[#e6eaee] bg-[#fafbfc] p-3">
                <div className="text-[11px] font-bold text-[#6d7a87] uppercase">
                  Payment coupon fixtures
                </div>
                <div className="mt-1 text-[16px] font-bold text-[#22292f]">
                  {paymentCouponFixtures.length} rows
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#5c6873]">
                  {unlinkedCoupons} rows with blank property/unit/lease IDs preserved as null
                </div>
              </div>
              <div className="rounded border border-[#e6eaee] bg-[#fafbfc] p-3">
                <div className="text-[11px] font-bold text-[#6d7a87] uppercase">
                  Import Version
                </div>
                <div className="mt-1 font-mono text-[13px] font-semibold text-[#22292f]">
                  {DATASET_PROVENANCE.importVersion}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[#6d7a87]">
              Currently viewing the <strong>{activeEnvironmentId}</strong> training sandbox
              environment. Switch to <strong>Portfolio 2026</strong> in the header bar to inspect
              all {DATASET_PROVENANCE.expectedTableCount} imported tables (
              {DATASET_PROVENANCE.expectedRowCount.toLocaleString()} rows).
            </p>
          )}
        </div>
      </div>
    );
  }

  if (surface === 'account-my-settings' || surface === 'account-sign-out') {
    return (
      <div className="p-6" data-testid={`settings.${surface}.page`}>
        <PageHeader title={surface === 'account-sign-out' ? 'Sign out' : 'My settings'} />

        <div className="rounded-[4px] border border-[#dce1e5] bg-white p-5 text-[12.5px] text-[#45505a]">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#22292f]">
            <Users className="h-4 w-4 text-[#2974a6]" />
            Local simulator session ({portalRole} view)
          </div>
          <p className="mt-2 leading-relaxed">
            {surface === 'account-sign-out'
              ? 'Real authentication and sign-out screens are intentionally omitted from this independent offline staff training simulator. You remain in the local staff session with zero external credentials.'
              : 'Staff account profile editing, password management, and two-factor authentication enrollment are simulated locally and do not connect to any external Buildium account.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPortalRole('staff')}
              className="rounded-[3px] border border-[#cfd5da] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#22292f] hover:bg-[#f4f6f8]"
            >
              Confirm Staff View
            </button>
            <Link
              to="/dashboard"
              className="rounded-[3px] bg-[#66b376] px-3.5 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#56a366]"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const heading =
    customTitle ??
    (surface === 'custom-fields'
      ? 'Custom fields'
      : surface === 'workflows'
        ? 'Workflows'
        : 'Help & Support');

  const Icon =
    surface === 'workflows' ? Workflow : surface === 'help-support' ? HelpCircle : Sliders;

  return (
    <div className="p-6" data-testid={`settings.${surface}.page`}>
      <PageHeader title={heading} />

      <div className="rounded-[4px] border border-[#dce1e5] bg-white p-5 text-[12.5px] text-[#45505a]">
        <div className="flex items-center gap-2 text-[14px] font-bold text-[#22292f]">
          <Icon className="h-4 w-4 text-[#2974a6]" />
          {surface === 'help-support'
            ? 'Offline training help boundary'
            : `${heading} (Read-only offline boundary)`}
        </div>
        <p className="mt-2 leading-relaxed">
          {surface === 'help-support'
            ? 'External Buildium Help Center articles, Academy courses, support ticketing, and status pages are disabled inside this independent offline training sandbox. Use Practice Mode in the bottom bar for guided hands-on lessons.'
            : `${heading} configuration is displayed as a read-only boundary in this offline training sandbox so staff can inspect navigation structure without modifying global schema or external automation rules.`}
        </p>
      </div>
    </div>
  );
};
