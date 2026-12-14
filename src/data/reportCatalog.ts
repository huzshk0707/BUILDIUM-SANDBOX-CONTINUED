import type { ReportCatalogItem } from '../types/domain';

export type { ReportCatalogItem };

export const REPORT_CATALOG: ReportCatalogItem[] = [
  {
    id: 'rep-rent-roll',
    slug: 'rent-roll',
    title: 'Rent roll',
    description:
      'Rent balance due by property and tenant, i.e. lease date, market rent, recurring rent, credit, and deposits held.',
    category: 'Rental',
    isFavorite: true,
    isImplemented: true,
  },
  {
    id: 'rep-income-statement-detailed',
    slug: 'income-statement-detailed',
    title: 'Income statement detailed',
    description: 'Income and expense transaction details by property for a specified time frame.',
    category: 'Financial',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-income-statement-by-unit',
    slug: 'income-statement-by-unit',
    title: 'Income statement by unit',
    description: 'Income and expenses broken down by unit or property level for a specified time frame.',
    category: 'Financial',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-balance-sheet',
    slug: 'balance-sheet',
    title: 'Balance sheet',
    description: 'Assets, liabilities, and equity by property as of a specific date.',
    category: 'Financial',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-cash-flow',
    slug: 'cash-flow-statement',
    title: 'Cash flow statement',
    description: 'Changes in cash by property during a specified time frame.',
    category: 'Financial',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-cash-flow-consolidated',
    slug: 'cash-flow-statement-consolidated',
    title: 'Cash flow statement consolidated',
    description:
      'Total changes in cash across selected properties during a specified time frame (Sandbox-only).',
    category: 'Financial',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-rental-owner-statement',
    slug: 'rental-owner-statement',
    title: 'Rental owner statement',
    description:
      'Beginning cash, additions, subtractions, adjustments, and funds available for owner distribution.',
    category: 'Financial',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-unpaid-bills-property',
    slug: 'unpaid-bills-by-property',
    title: 'Unpaid bills by property',
    description: 'Unpaid bills and unused credits by property as of a specific date.',
    category: 'Financial',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-unpaid-bills-vendor',
    slug: 'unpaid-bills-by-vendor',
    title: 'Unpaid bills by vendor',
    description: 'Unpaid bills and aging by vendor as of a specific date (Sandbox-only).',
    category: 'Financial',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-delinquent-tenants',
    slug: 'delinquent-tenants',
    title: 'Delinquent tenants',
    description: 'Tenants with outstanding ledger balances as of a specific date.',
    category: 'Rental',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-open-tasks',
    slug: 'open-tasks',
    title: 'Open tasks',
    description:
      'Open tasks by property, assignee, and task type during a specified time frame.',
    category: 'Task',
    isFavorite: false,
    isImplemented: true,
  },
  {
    id: 'rep-tasks-performance',
    slug: 'tasks-performance',
    title: 'Tasks performance',
    description:
      'Task completion speed and backlog volume by assignee and property (preview/future entry — not executed in trial).',
    category: 'Task',
    isFavorite: false,
    isImplemented: false,
  },
  {
    id: 'rep-completed-tasks',
    slug: 'completed-tasks',
    title: 'Completed tasks',
    description:
      'Completed tasks by property, assignee, and completion date (preview/future entry — not executed in trial).',
    category: 'Task',
    isFavorite: false,
    isImplemented: false,
  },
  {
    id: 'rep-work-sessions',
    slug: 'work-sessions',
    title: 'Work sessions',
    description:
      'Recorded maintenance work sessions by staff and property (preview/future entry — not executed in trial).',
    category: 'Task',
    isFavorite: false,
    isImplemented: false,
  },
];

export const reportCatalog = REPORT_CATALOG;
