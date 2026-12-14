import type { TaskHintItem } from '../types/taskMode';

/**
 * Optional, learner-safe hints for Phase 8B executable accounting assignments.
 * Never reveals private grading keys, exact answers, or expected report totals.
 */
export const PHASE8B_TASK_HINTS: Record<string, TaskHintItem[]> = {
  'INC-01': [
    {
      id: 'inc01-h1',
      title: 'Where to post a tenant rent charge',
      body: 'Open Rentals -> Rent roll -> TRAINING-05 -> Financials (Ledger) and click Enter charge. Verify the date, Rent Income account, and contractual rent amount.',
    },
    {
      id: 'inc01-h2',
      title: 'Charge only — no receipt or deposit',
      body: 'Only the November rent charge was requested. Do not record a payment or bank deposit.',
    },
  ],
  'INC-02': [
    {
      id: 'inc02-h1',
      title: 'Inspect the check stub before posting',
      body: 'Download and open the attached check stub PDF for the exact date, check number, payment method, and amount, then use Receive payment on the TRAINING-05 ledger.',
    },
    {
      id: 'inc02-h2',
      title: 'Keep in Undeposited Funds',
      body: 'Receiving a tenant payment automatically places it into Undeposited Funds. Do not record a bank deposit yet.',
    },
  ],
  'INC-03': [
    {
      id: 'inc03-h1',
      title: 'Record a deposit from Undeposited Funds',
      body: 'Open Accounting -> Banking -> Trust account and click Record deposit. Select the existing Nov 5 undeposited check rather than posting a second tenant payment.',
    },
  ],
  'INC-04': [
    {
      id: 'inc04-h1',
      title: 'Post charge first, then receive payment',
      body: 'Open Sample property Unit A (Sample lease A). Enter the Nov 1 Rent Income charge first, then use Receive payment with the details on the attached receipt slip.',
    },
  ],
  'INC-05': [
    {
      id: 'inc05-h1',
      title: 'Match exact check numbers from the deposit slip',
      body: 'Two undeposited receipts share the same $200 amount. Open the attached deposit slip PDF and verify each check number/unit before checking boxes in Record deposit.',
    },
  ],
  'INC-06': [
    {
      id: 'inc06-h1',
      title: 'Check the ledger before posting',
      body: 'Compare the forwarded check date, number, and amount against existing receipts on the TRAINING-05 ledger. If already posted, do not enter a duplicate—submit the structured explanation.',
    },
  ],
  'INC-07': [
    {
      id: 'inc07-h1',
      title: 'Check all leases linked to the payer',
      body: 'Inspect Rent roll to see which active leases belong to the payer on the check. Without written allocation instructions, hold the check and request clarification instead of guessing.',
    },
  ],
  'INC-08': [
    {
      id: 'inc08-h1',
      title: 'Trace across Lease Ledger and Banking',
      body: 'Review TRAINING-05’s ledger for the charge and receipt IDs, then check Accounting -> Banking -> Trust account for the linked deposit ID. Do not alter any entries.',
    },
  ],
  'EXP-02': [
    {
      id: 'exp02-h1',
      title: 'Code building-wide work to Property Level',
      body: 'Open Accounting -> Bills -> Record bill. Leave the unit at Property Level (whole building), attach MC-320.pdf, and leave the bill unpaid.',
    },
  ],
  'EXP-03': [
    {
      id: 'exp03-h1',
      title: 'Keep each building’s invoice on its own bill',
      body: 'Record two separate unpaid bills—one for Sample property with MC-321.pdf attached and one for Cedar Court [TRAINING] with CC-322.pdf attached.',
    },
  ],
  'EXP-04': [
    {
      id: 'exp04-h1',
      title: 'Use multiple line items on one bill',
      body: 'In Record bill, add a second line item so one bill (MC-323) allocates directly to Unit A and Unit B per the job allocation sheet, with no property-level line.',
    },
  ],
  'EXP-05': [
    {
      id: 'exp05-h1',
      title: 'Search existing bills before entering',
      body: 'Inspect Accounting -> Bills for matching vendor, reference number, date, and amount. If already entered, do not add a duplicate bill—report the existing bill details.',
    },
  ],
  'EXP-06': [
    {
      id: 'exp06-h1',
      title: 'Distinguish invoice date from due date',
      body: 'Use the November invoice date as the Bill Date and the December date as the Due Date. That keeps the expense in November while aging it as Current on Nov 30.',
    },
  ],
  'EXP-07': [
    {
      id: 'exp07-h1',
      title: 'Do not post when source evidence conflicts',
      body: 'Compare the service address printed on MC-326.pdf with Pam’s email request. Hold the invoice and request property confirmation before recording anything.',
    },
  ],
  'EXP-08': [
    {
      id: 'exp08-h1',
      title: 'Attach to the existing bill without re-entering',
      body: 'Open Accounting -> Bills, click the existing MC-101 bill row to open Saved Bill Details, and upload MC-101.pdf there without changing any dollar amounts or payment history.',
    },
  ],
  'AR-01': [
    {
      id: 'ar01-h1',
      title: 'Inspect the lease ledger without making changes',
      body: 'Open TRAINING-05’s Financials ledger, note the charge ID, payment ID, and remaining balance, and report them in Submit Work.',
    },
  ],
  'AR-02': [
    {
      id: 'ar02-h1',
      title: 'Apply final check on the exact receipt date',
      body: 'Open TRAINING-05 -> Receive payment and enter the check date, check number, and amount from the attached check stub without modifying the earlier partial payment.',
    },
  ],
  'AR-03': [
    {
      id: 'ar03-h1',
      title: 'Use Charge-level AR allocation in Receive payment',
      body: 'On Unit B -> Receive payment, expand or fill the Charge-level AR allocation amounts explicitly for the October charge and November charge as instructed on the notice.',
    },
  ],
  'AR-04': [
    {
      id: 'ar04-h1',
      title: 'Check each Sample property lease as of Nov 30',
      body: 'Compare Unit A, Unit B, and TRAINING-05 balances as of 11/30/2026 (or run Delinquent tenants as of 11/30/2026). Report only delinquent leases without sending notices.',
    },
  ],
  'AR-05': [
    {
      id: 'ar05-h1',
      title: 'Never post an unsupported tenant claim',
      body: 'Compare the resident’s claim against verified ledger receipts on TRAINING-05. Report the difference and request proof of payment without posting an entry.',
    },
  ],
  'AR-06': [
    {
      id: 'ar06-h1',
      title: 'Check the sign of the ledger balance',
      body: 'On Unit A’s ledger, compare total charges vs total payments. A negative tenant balance means the tenant overpaid (a credit), not that they owe money.',
    },
  ],
  'AR-07': [
    {
      id: 'ar07-h1',
      title: 'Compare transactions dated on/before Nov 30 vs after Nov 30',
      body: 'Review TRAINING-05’s ledger dates carefully. A payment dated in December reduces the Dec 3 current balance without changing the historical Nov 30 cutoff balance.',
    },
  ],
  'AR-08': [
    {
      id: 'ar08-h1',
      title: 'Match by unique lease/unit reference, never surname',
      body: 'Open the attached check PDF to confirm the exact lease/unit reference before opening Receive payment. Leave the other tenant’s ledger untouched.',
    },
  ],
  'AP-01': [
    {
      id: 'ap01-h1',
      title: 'Select only the approved bill in Pay bills by check',
      body: 'Open Accounting -> Bills -> Pay bills by check, select only MC-101, verify the bank account, pay date, and amount from Pam’s approval memo, and leave MC-102 unchecked.',
    },
  ],
  'AP-02': [
    {
      id: 'ap02-h1',
      title: 'Enter the approved partial amount in Amount to pay',
      body: 'In Pay bills by check, select MC-101 and edit the Amount to pay to the exact approved partial payment before preparing and confirming the check.',
    },
  ],
  'AP-03': [
    {
      id: 'ap03-h1',
      title: 'Pay the remaining balance on the approved date',
      body: 'In Pay bills by check, pay the remaining balance on MC-101 using the approved Nov 26 pay date. Do not alter the earlier Nov 12 partial check.',
    },
  ],
  'AP-04': [
    {
      id: 'ap04-h1',
      title: 'Save a payment proposal instead of confirming payment',
      body: 'Open Pay bills by check (set Property filter to All properties if needed so Cedar Court is visible), select CC-201, click Prepare payment, and click "Save proposal for approval (no payment)".',
    },
  ],
  'AP-05': [
    {
      id: 'ap05-h1',
      title: 'Pay only the bills marked APPROVED on the schedule',
      body: 'In Pay bills by check, check ONLY the approved Sample property bills for the Nov 27 schedule and leave the unapproved Cedar Court bill unchecked.',
    },
  ],
  'AP-06': [
    {
      id: 'ap06-h1',
      title: 'Check prior payments before authorizing a check',
      body: 'Inspect MC-101 in Accounting -> Bills to see what has already been paid. Calculate the overpayment risk and hold payment pending corrected authorization.',
    },
  ],
  'AP-07': [
    {
      id: 'ap07-h1',
      title: 'Trace the paid bill to the Bank Register',
      body: 'Open Accounting -> Bills -> Paid bills (or inspect MC-101) and cross-check the check number and transaction ID in Accounting -> Banking -> Rent account.',
    },
  ],
  'AP-08': [
    {
      id: 'ap08-h1',
      title: 'Filter by vendor and compare due dates to Nov 30',
      body: 'Inspect Accounting -> Bills for Sample vendor only. Exclude paid bills and other vendors, and separate bills due before Nov 30 (overdue) from bills due in December (current).',
    },
  ],
};
