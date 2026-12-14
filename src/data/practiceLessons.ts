import type { PracticePresetName } from './practicePresets';
import { ACCOUNTING_LESSONS } from './accountingLessons';
import { REPORTS_LESSONS } from './reportsLessons';
import { PHASE3_ACCOUNTING_LESSONS, PHASE3_REPORTS_LESSONS } from './phase3Lessons';
import { PHASE4_LEASING_LESSONS } from './phase4Lessons';
import { PHASE5_MAINTENANCE_TASKS_LESSONS } from './phase5Lessons';
import { PHASE6_COMM_ROLES_LESSONS } from './phase6Lessons';

export type PracticeActionType = 'click' | 'input' | 'select';
export type PracticeLessonModule =
  | 'rentals'
  | 'leasing'
  | 'maintenance-tasks'
  | 'communication-roles'
  | 'accounting'
  | 'reports';

export interface PracticeStep {
  id: string;
  title: string;
  instruction: string;
  targetTestId: string;
  actionType: PracticeActionType;
  expectedValue?: string;
  hint?: string;
}

export interface PracticeLesson {
  id: string;
  module: PracticeLessonModule;
  title: string;
  objective: string;
  startingRoute: string;
  preset: PracticePresetName;
  steps: PracticeStep[];
}

export const RENTALS_LESSONS: PracticeLesson[] = [
  {
    id: 'rentals-navigate-rent-roll',
    module: 'rentals',
    title: 'Navigate to Rent roll and open a lease',
    objective: 'Use the left navigation to open Rent roll and click into a tenant lease ledger.',
    startingRoute: '/dashboard',
    preset: 'default',
    steps: [
      {
        id: 'rentals-navigate-rent-roll-step-1',
        title: 'Open Rentals in the sidebar',
        instruction: 'Click Rentals in the left navigation sidebar.',
        targetTestId: 'nav.sidebar.rentals',
        actionType: 'click',
        hint: 'Find Rentals with the building icon in the dark navy sidebar on the left.',
      },
      {
        id: 'rentals-navigate-rent-roll-step-2',
        title: 'Open Rent roll from the flyout',
        instruction: 'Click Rent roll in the Rentals menu.',
        targetTestId: 'nav.flyout.rentals.rent-roll',
        actionType: 'click',
        hint: 'Hover over Rentals if the submenu closed, then click Rent roll.',
      },
      {
        id: 'rentals-navigate-rent-roll-step-3',
        title: 'Open a lease from Rent roll',
        instruction: 'Click Sample lease A in the Rent roll table to open the lease.',
        targetTestId: 'rentals.rent-roll.table.row.lease-a.lease-link',
        actionType: 'click',
        hint: 'Click Sample lease A in the LEASE column of the Rent roll table.',
      },
    ],
  },
  {
    id: 'rentals-enter-charge',
    module: 'rentals',
    title: 'Enter a monthly rent charge',
    objective: 'Post a $1,200.00 November rent charge to the tenant lease ledger.',
    startingRoute: '/rentals/leases/lease-training-05/financials/ledger',
    preset: 'empty-ledger',
    steps: [
      {
        id: 'rentals-enter-charge-step-1',
        title: 'Open the Enter charge form',
        instruction: 'Click Enter charge in the lease ledger toolbar.',
        targetTestId: 'rentals.ledger.action.enter-charge',
        actionType: 'click',
        hint: 'Locate the white Enter charge button beside Receive payment above the ledger table.',
      },
      {
        id: 'rentals-enter-charge-step-2',
        title: 'Enter the charge date',
        instruction: 'Enter 11/1/2026 in the DATE field (or press Enter to confirm).',
        targetTestId: 'rentals.charge-form.input.date',
        actionType: 'input',
        expectedValue: '11/1/2026',
        hint: 'Make sure the DATE field contains 11/1/2026.',
      },
      {
        id: 'rentals-enter-charge-step-3',
        title: 'Enter the charge amount',
        instruction: 'Enter 1200 in the AMOUNT field.',
        targetTestId: 'rentals.charge-form.input.amount',
        actionType: 'input',
        expectedValue: '1200',
        hint: 'Type 1200 (or $1,200.00) into the AMOUNT field.',
      },
      {
        id: 'rentals-enter-charge-step-4',
        title: 'Enter the charge memo',
        instruction: 'Enter Lesson 5 November rent in the MEMO field.',
        targetTestId: 'rentals.charge-form.input.memo',
        actionType: 'input',
        expectedValue: 'Lesson 5 November rent',
        hint: 'Type "Lesson 5 November rent" into the MEMO input.',
      },
      {
        id: 'rentals-enter-charge-step-5',
        title: 'Save the charge',
        instruction: 'Click Save to record the $1,200.00 charge on the lease ledger.',
        targetTestId: 'rentals.charge-form.action.save',
        actionType: 'click',
        hint: 'Click the green Save button at the bottom of the Enter charge form.',
      },
    ],
  },
  {
    id: 'rentals-receive-payment',
    module: 'rentals',
    title: 'Receive a partial check payment',
    objective: 'Record a $750.00 Check payment against the open $1,200.00 rent balance.',
    startingRoute: '/rentals/leases/lease-training-05/financials/ledger',
    preset: 'after-charge',
    steps: [
      {
        id: 'rentals-receive-payment-step-1',
        title: 'Open the Receive payment form',
        instruction: 'Click Receive payment in the lease ledger toolbar.',
        targetTestId: 'rentals.ledger.action.receive-payment',
        actionType: 'click',
        hint: 'Click the green Receive payment button above the ledger table.',
      },
      {
        id: 'rentals-receive-payment-step-2',
        title: 'Enter the payment date',
        instruction: 'Enter 11/5/2026 in the DATE field (or press Enter to confirm).',
        targetTestId: 'rentals.payment-form.input.date',
        actionType: 'input',
        expectedValue: '11/5/2026',
        hint: 'Make sure the DATE field reads 11/5/2026.',
      },
      {
        id: 'rentals-receive-payment-step-3',
        title: 'Enter the payment amount',
        instruction: 'Enter 750 in the AMOUNT field.',
        targetTestId: 'rentals.payment-form.input.amount',
        actionType: 'input',
        expectedValue: '750',
        hint: 'Type 750 (or $750.00) in the AMOUNT field.',
      },
      {
        id: 'rentals-receive-payment-step-4',
        title: 'Confirm the payment method',
        instruction: 'Confirm the PAYMENT METHOD is Check.',
        targetTestId: 'rentals.payment-form.select.method',
        actionType: 'select',
        expectedValue: 'Check',
        hint: 'Click the PAYMENT METHOD dropdown and select Check.',
      },
      {
        id: 'rentals-receive-payment-step-5',
        title: 'Enter the payment memo',
        instruction: 'Enter Lesson 5 offline rent receipt in the MEMO field.',
        targetTestId: 'rentals.payment-form.input.memo',
        actionType: 'input',
        expectedValue: 'Lesson 5 offline rent receipt',
        hint: 'Type "Lesson 5 offline rent receipt" into the MEMO input.',
      },
      {
        id: 'rentals-receive-payment-step-6',
        title: 'Save the payment',
        instruction: 'Click Save to post the $750.00 payment and update the lease balance to $450.00.',
        targetTestId: 'rentals.payment-form.action.save',
        actionType: 'click',
        hint: 'Click the green Save button at the bottom of the Receive payment form.',
      },
    ],
  },
  {
    id: 'rentals-view-receipt',
    module: 'rentals',
    title: 'Inspect a payment receipt in transaction detail',
    objective:
      'Open a recorded payment from the ledger, verify its amount, preview print receipt, and close.',
    startingRoute: '/rentals/leases/lease-training-05/financials/ledger',
    preset: 'after-payment',
    steps: [
      {
        id: 'rentals-view-receipt-step-1',
        title: 'Open the payment row',
        instruction: 'Click the 11/5/2026 Payment row ($750.00) in the ledger table.',
        targetTestId: 'rentals.ledger.table.row.tx-payment-1',
        actionType: 'click',
        hint: 'Click anywhere on the Payment row dated 11/5/2026 in the Ledger table.',
      },
      {
        id: 'rentals-view-receipt-step-2',
        title: 'Verify the payment amount',
        instruction: 'Click the Amount field ($750.00) in the transaction detail view to confirm it.',
        targetTestId: 'rentals.tx-detail.field.amount',
        actionType: 'click',
        hint: 'Find the AMOUNT field displaying $750.00 in the right detail pane and click it.',
      },
      {
        id: 'rentals-view-receipt-step-3',
        title: 'Preview Print receipt',
        instruction: 'Click Print receipt in the payment detail header.',
        targetTestId: 'rentals.tx-detail.action.print-receipt',
        actionType: 'click',
        hint: 'Click the Print receipt button at the top right of the Payment detail pane.',
      },
      {
        id: 'rentals-view-receipt-step-4',
        title: 'Close the transaction detail overlay',
        instruction: 'Click Done to close the transaction detail overlay and return to the ledger.',
        targetTestId: 'rentals.tx-detail.action.done',
        actionType: 'click',
        hint: 'Click the green Done button in the bottom-left footer bar.',
      },
    ],
  },
];

export const PRACTICE_LESSONS: PracticeLesson[] = [
  ...RENTALS_LESSONS,
  ...PHASE4_LEASING_LESSONS,
  ...PHASE5_MAINTENANCE_TASKS_LESSONS,
  ...PHASE6_COMM_ROLES_LESSONS,
  ...ACCOUNTING_LESSONS,
  ...PHASE3_ACCOUNTING_LESSONS,
  ...REPORTS_LESSONS,
  ...PHASE3_REPORTS_LESSONS,
];

export function getLessonById(lessonId: string | null): PracticeLesson | undefined {
  if (!lessonId) return undefined;
  return PRACTICE_LESSONS.find((lesson) => lesson.id === lessonId);
}

export function getNextLesson(lessonId: string | null): PracticeLesson | undefined {
  if (!lessonId) return undefined;
  const idx = PRACTICE_LESSONS.findIndex((lesson) => lesson.id === lessonId);
  if (idx === -1 || idx + 1 >= PRACTICE_LESSONS.length) return undefined;
  return PRACTICE_LESSONS[idx + 1];
}
