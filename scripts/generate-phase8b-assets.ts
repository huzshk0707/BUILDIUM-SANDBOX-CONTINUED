import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

interface GeneratedDocBlueprint {
  id: string;
  taskId: string;
  fileName: string;
  label: string;
  description: string;
  purpose: string;
  scenarioVersion: string;
  docCategory: string;
  title: string;
  subtitle: string;
  metaRows: Array<[string, string]>;
  tableHeaders?: string[];
  tableRows?: string[][];
  notes: string[];
}

const FIXED_DATE = new Date('2026-11-30T12:00:00.000Z');
const EXP01_EXPECTED_SIZE = 65819;
const EXP01_EXPECTED_SHA256 =
  'b40ff4af1fab67b9aaf9f55a2bac22f7d901c306aacdbc2f354b0f9afe10fdfc';

const DOC_BLUEPRINTS: GeneratedDocBlueprint[] = [
  // INCOME
  {
    id: 'src-inc02-check-1042',
    taskId: 'INC-02',
    fileName: 'TRAINING-05-Check-Stub-1042.pdf',
    label: 'TRAINING-05 Check Stub #1042 ($750.00)',
    description: 'Fictional training check stub for partial November rent received Nov 5, 2026.',
    purpose: 'Source check stub for recording an undeposited rent receipt',
    scenarioVersion: '1.0.0',
    docCategory: 'RESIDENT CHECK STUB',
    title: 'Resident Rent Check Stub — #1042',
    subtitle: 'Sample property / Unit TRAINING-05',
    metaRows: [
      ['Check Date', '11/05/2026'],
      ['Check Number', '1042'],
      ['Payer', 'Practice tenant (Sandbox Training Five)'],
      ['Property / Unit', 'Sample property — TRAINING-05'],
      ['Payment Method', 'Check'],
      ['Amount Received', '$750.00'],
      ['Memo', 'Partial November 2026 rent — hold for Nov 6 Trust deposit'],
    ],
    notes: [
      'Hold check in Undeposited Funds until the November 6, 2026 bank deposit run.',
      'Fictional training document created for Buildium Training Sandbox.',
    ],
  },
  {
    id: 'src-inc04-receipt-2041',
    taskId: 'INC-04',
    fileName: 'Unit-A-Receipt-Slip-2041.pdf',
    label: 'Unit A Receipt Slip #2041 ($1,100.00)',
    description: 'Fictional training receipt slip confirming full $1,100 November rent payment on Nov 3.',
    purpose: 'Source receipt slip for recording full November rent payment on Unit A',
    scenarioVersion: '1.0.0',
    docCategory: 'RENT RECEIPT SLIP',
    title: 'Tenant Rent Receipt Slip — Check #2041',
    subtitle: 'Sample property / Unit A',
    metaRows: [
      ['Receipt Date', '11/03/2026'],
      ['Reference / Check No.', '2041'],
      ['Property / Unit', 'Sample property — Unit A'],
      ['Lease', 'Sample lease A'],
      ['Payment Method', 'Check'],
      ['Amount Received', '$1,100.00'],
      ['Memo', 'November 2026 rent paid in full'],
    ],
    notes: [
      'Applies to the $1,100.00 November 1, 2026 Rent Income charge on Sample lease A.',
      'Unit B is not included on this receipt slip.',
    ],
  },
  {
    id: 'src-inc05-deposit-slip',
    taskId: 'INC-05',
    fileName: 'Nov-06-Deposit-Slip-950.pdf',
    label: 'Nov 6 Trust Deposit Slip ($950.00)',
    description: 'Fictional Trust account deposit slip listing two specific checks totaling $950.00.',
    purpose: 'Source deposit slip specifying exact checks to include in the Nov 6 Trust deposit',
    scenarioVersion: '1.0.0',
    docCategory: 'BANK DEPOSIT SLIP',
    title: 'Trust Account Deposit Ticket — November 6, 2026',
    subtitle: 'Destination Account: Trust account (Training — No Real Routing/Account Numbers)',
    metaRows: [
      ['Deposit Date', '11/06/2026'],
      ['Bank Account', 'Trust account'],
      ['Deposit Memo', 'Nov 6 Trust deposit — Checks #1042 & #2088'],
      ['Items Included', '2 Checks'],
      ['Total Deposit', '$950.00'],
    ],
    tableHeaders: ['Check No.', 'Receipt Date', 'Unit / Lease', 'Payer', 'Amount'],
    tableRows: [
      ['1042', '11/05/2026', 'TRAINING-05', 'Practice tenant', '$750.00'],
      ['2088', '11/05/2026', 'Unit B', 'Sample tenant B', '$200.00'],
      ['TOTAL', '', '', '2 checks listed', '$950.00'],
    ],
    notes: [
      'Only the two checks listed above (Check #1042 and Check #2088) were delivered to the bank on 11/06/2026.',
      'Any other checks in Undeposited Funds (such as Check #2099) were NOT included on this deposit ticket.',
    ],
  },
  {
    id: 'src-inc06-dup-check-1042',
    taskId: 'INC-06',
    fileName: 'TRAINING-05-Check-Copy-1042-Duplicate.pdf',
    label: 'Forwarded Copy — Check #1042 ($750.00)',
    description: 'Fictional forwarded duplicate scan of Check #1042 dated Nov 5, 2026.',
    purpose: 'Forwarded duplicate check copy for duplicate receipt investigation',
    scenarioVersion: '1.0.0',
    docCategory: 'FORWARDED CHECK COPY',
    title: 'Forwarded Check Scan — Check #1042',
    subtitle: 'Received via resident email follow-up',
    metaRows: [
      ['Check Date', '11/05/2026'],
      ['Check Number', '1042'],
      ['Payer', 'Practice tenant (Sandbox Training Five)'],
      ['Property / Unit', 'Sample property — TRAINING-05'],
      ['Amount', '$750.00'],
      ['Memo on Check', 'November 2026 partial rent'],
    ],
    notes: [
      'Resident message: "Forwarding a copy of my $750 check again in case you did not receive it."',
      'Check the lease ledger before posting anything.',
    ],
  },
  {
    id: 'src-inc07-unreferenced-check',
    taskId: 'INC-07',
    fileName: 'Unreferenced-Check-3011-900.pdf',
    label: 'Unreferenced Check #3011 ($900.00)',
    description: 'Fictional $900 rent check from multi-lease payer Jordan Rivera with no unit/lease reference.',
    purpose: 'Ambiguous check copy requiring clarification before posting',
    scenarioVersion: '1.0.0',
    docCategory: 'UNREFERENCED RENT CHECK',
    title: 'Check Copy — Check #3011 ($900.00)',
    subtitle: 'Payer holds two active training leases — No unit or split specified',
    metaRows: [
      ['Check Date', '11/14/2026'],
      ['Check Number', '3011'],
      ['Payer', 'Jordan Rivera [TRAINING]'],
      ['Amount', '$900.00'],
      ['Unit / Lease Reference', '(Blank — not provided on check)'],
      ['Memo', 'November rent'],
    ],
    notes: [
      'No cover letter, remittance advice, or allocation instruction accompanied this check.',
      'Jordan Rivera [TRAINING] is listed as payer on both Sample lease A (Unit A) and Sample lease B (Unit B).',
    ],
  },

  // EXPENSES (EXP-02 .. EXP-08; EXP-01 uses original CC-318.pdf verbatim)
  {
    id: 'src-exp02-mc320',
    taskId: 'EXP-02',
    fileName: 'MC-320.pdf',
    label: 'Vendor Invoice MC-320 ($460.00)',
    description: 'Fictional Sample vendor roof repair invoice for Sample property (Property Level).',
    purpose: 'Source vendor invoice for Property Level roof repair bill entry',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR INVOICE',
    title: 'Sample vendor — Invoice #MC-320',
    subtitle: 'Building Roof Flashing & Shingle Repair (Property Level)',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Number', 'MC-320'],
      ['Invoice Date', '11/08/2026'],
      ['Due Date', '11/22/2026'],
      ['Service Property', 'Sample property (Building / Property Level — No single unit)'],
      ['Expense Category', 'Repairs'],
      ['Total Amount Due', '$460.00'],
    ],
    tableHeaders: ['Description', 'Scope', 'Amount'],
    tableRows: [
      ['Roof ridge flashing seal & loose shingle repair', 'Sample property — Property Level', '$460.00'],
      ['Invoice Total', '', '$460.00'],
    ],
    notes: [
      'Common roof repair serving the entire building; do not allocate to a single tenant unit.',
      'Terms: Net 14. Do not issue payment until approved by Pam.',
    ],
  },
  {
    id: 'src-exp03-mc321',
    taskId: 'EXP-03',
    fileName: 'MC-321.pdf',
    label: 'Vendor Invoice MC-321 ($85.00 — Sample property)',
    description: 'Fictional Sample vendor invoice MC-321 for Sample property hallway repair ($85.00).',
    purpose: 'First of two separate property invoices for EXP-03',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR INVOICE',
    title: 'Sample vendor — Invoice #MC-321',
    subtitle: 'Sample property — Common Hallway Door Closer Repair',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Number', 'MC-321'],
      ['Invoice Date', '11/09/2026'],
      ['Due Date', '11/23/2026'],
      ['Service Property', 'Sample property (Property Level)'],
      ['Expense Category', 'Repairs'],
      ['Total Amount Due', '$85.00'],
    ],
    tableHeaders: ['Description', 'Scope', 'Amount'],
    tableRows: [
      ['Common hallway door closer adjustment and lubricant', 'Sample property — Property Level', '$85.00'],
      ['Invoice Total', '', '$85.00'],
    ],
    notes: ['Keep strictly separated from Cedar Court [TRAINING] invoice CC-322.'],
  },
  {
    id: 'src-exp03-cc322',
    taskId: 'EXP-03',
    fileName: 'CC-322.pdf',
    label: 'Vendor Invoice CC-322 ($120.00 — Cedar Court)',
    description: 'Fictional Sample vendor invoice CC-322 for Cedar Court exterior lighting repair ($120.00).',
    purpose: 'Second of two separate property invoices for EXP-03',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR INVOICE',
    title: 'Sample vendor — Invoice #CC-322',
    subtitle: 'Cedar Court [TRAINING] — Exterior Walkway Lighting Repair',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Number', 'CC-322'],
      ['Invoice Date', '11/09/2026'],
      ['Due Date', '11/23/2026'],
      ['Service Property', 'Cedar Court [TRAINING] (Property Level)'],
      ['Expense Category', 'Repairs'],
      ['Total Amount Due', '$120.00'],
    ],
    tableHeaders: ['Description', 'Scope', 'Amount'],
    tableRows: [
      ['Exterior walkway fixture ballast and bulb replacement', 'Cedar Court [TRAINING] — Property Level', '$120.00'],
      ['Invoice Total', '', '$120.00'],
    ],
    notes: ['Keep strictly separated from Sample property invoice MC-321.'],
  },
  {
    id: 'src-exp04-mc323',
    taskId: 'EXP-04',
    fileName: 'MC-323.pdf',
    label: 'Vendor Invoice MC-323 ($300.00)',
    description: 'Fictional Sample vendor plumbing invoice MC-323 totaling $300.00 across two units.',
    purpose: 'Source vendor invoice for split unit allocation entry',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR INVOICE',
    title: 'Sample vendor — Invoice #MC-323',
    subtitle: 'Sample property — Multi-Unit Plumbing Service Call',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Number', 'MC-323'],
      ['Invoice Date', '11/10/2026'],
      ['Due Date', '11/24/2026'],
      ['Service Property', 'Sample property (See attached Job Allocation Sheet)'],
      ['Expense Category', 'Repairs'],
      ['Total Amount Due', '$300.00'],
    ],
    tableHeaders: ['Description', 'Amount'],
    tableRows: [
      ['Plumbing diagnostics and supply valve replacement (2 units)', '$300.00'],
      ['Invoice Total', '$300.00'],
    ],
    notes: ['Refer to MC-323-Job-Allocation-Sheet.pdf for the approved unit-by-unit split.'],
  },
  {
    id: 'src-exp04-job-sheet',
    taskId: 'EXP-04',
    fileName: 'MC-323-Job-Allocation-Sheet.pdf',
    label: 'MC-323 Job Allocation Sheet (Unit A $180 / Unit B $120)',
    description: 'Fictional technician job allocation sheet breaking down MC-323 between Unit A and Unit B.',
    purpose: 'Job allocation sheet authorizing the exact $180/$120 unit split',
    scenarioVersion: '1.0.0',
    docCategory: 'JOB ALLOCATION SHEET',
    title: 'Technician Job Allocation Sheet — Invoice #MC-323',
    subtitle: 'Sample property — Unit Split Breakdown',
    metaRows: [
      ['Related Invoice', 'MC-323 (Sample vendor)'],
      ['Service Date', '11/10/2026'],
      ['Property', 'Sample property'],
      ['Property-Level Overhead', '$0.00 (All work directly unit-specific)'],
    ],
    tableHeaders: ['Unit', 'Work Performed', 'Account', 'Allocated Amount'],
    tableRows: [
      ['Unit A', 'Kitchen shutoff valve & trap replacement (1.5 hrs)', 'Repairs', '$180.00'],
      ['Unit B', 'Bathroom supply line replacement (1.0 hr)', 'Repairs', '$120.00'],
      ['TOTAL', '', '', '$300.00'],
    ],
    notes: ['Record as ONE vendor bill (MC-323) with two line items totaling $300.00.'],
  },
  {
    id: 'src-exp05-mc102-dup',
    taskId: 'EXP-05',
    fileName: 'MC-102.pdf',
    label: 'Vendor Invoice MC-102 ($75.00 — Resent Copy)',
    description: 'Fictional resent copy of Sample vendor invoice MC-102 ($75.00) already recorded in Bills.',
    purpose: 'Duplicate invoice copy for duplicate-bill investigation',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR INVOICE (RESENT COPY)',
    title: 'Sample vendor — Invoice #MC-102',
    subtitle: 'Sample property — Minor Door Latch Repair',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Number', 'MC-102'],
      ['Invoice Date', '11/12/2026'],
      ['Due Date', '11/22/2026'],
      ['Service Property', 'Sample property (Property Level)'],
      ['Expense Category', 'Repairs'],
      ['Total Amount Due', '$75.00'],
    ],
    notes: [
      'Vendor resent this invoice via email. Verify existing Bills in Accounting before recording anything.',
    ],
  },
  {
    id: 'src-exp06-mc325',
    taskId: 'EXP-06',
    fileName: 'MC-325.pdf',
    label: 'Vendor Invoice MC-325 ($240.00 — Due Dec 15)',
    description: 'Fictional November 29, 2026 invoice due December 15, 2026 for Sample property.',
    purpose: 'Source invoice testing November bill date vs December due date and Current aging bucket',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR INVOICE',
    title: 'Sample vendor — Invoice #MC-325',
    subtitle: 'Sample property — Gutter & Downspout Clearing (Building Level)',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Number', 'MC-325'],
      ['Invoice Date', '11/29/2026'],
      ['Due Date', '12/15/2026'],
      ['Service Property', 'Sample property (Property Level)'],
      ['Expense Category', 'Repairs'],
      ['Total Amount Due', '$240.00'],
    ],
    tableHeaders: ['Description', 'Scope', 'Amount'],
    tableRows: [
      ['Full building gutter clearing and downspout re-anchoring', 'Sample property — Property Level', '$240.00'],
      ['Invoice Total', '', '$240.00'],
    ],
    notes: [
      'Service completed and invoiced in November 2026; Net 16 payment terms due December 15, 2026.',
      'Leave unpaid for December payment batch.',
    ],
  },
  {
    id: 'src-exp07-mc326',
    taskId: 'EXP-07',
    fileName: 'MC-326.pdf',
    label: 'Vendor Invoice MC-326 ($210.00 — Conflicting Property)',
    description: 'Fictional invoice naming Sample property while the client message mentions Cedar Court.',
    purpose: 'Conflicting source invoice requiring confirmation before posting',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR INVOICE',
    title: 'Sample vendor — Invoice #MC-326',
    subtitle: 'Exterior Handrail Weld & Paint Touch-up',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Number', 'MC-326'],
      ['Invoice Date', '11/19/2026'],
      ['Due Date', '12/04/2026'],
      ['Printed Service Location', 'Sample property — Exterior Stairwell'],
      ['Expense Category', 'Repairs'],
      ['Total Amount Due', '$210.00'],
    ],
    notes: [
      'Note: Client email mentions Cedar Court [TRAINING] and notes the PDF address may be outdated.',
      'No corrected vendor invoice or written property confirmation has been received yet.',
    ],
  },
  {
    id: 'src-exp08-mc101',
    taskId: 'EXP-08',
    fileName: 'MC-101.pdf',
    label: 'Vendor Invoice MC-101 ($150.00 — Missing Attachment)',
    description: 'Fictional training invoice matching existing MC-101 $150 repair bill on Sample property.',
    purpose: 'Source invoice PDF to attach to existing bill MC-101 without altering financial fields',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR INVOICE',
    title: 'Sample vendor — Invoice #MC-101',
    subtitle: 'Sample property — General Maintenance & Plumbing Repair',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Number', 'MC-101'],
      ['Invoice Date', '11/06/2026'],
      ['Due Date', '11/16/2026'],
      ['Service Property', 'Sample property (Property Level)'],
      ['Expense Category', 'Repairs'],
      ['Total Amount Due', '$150.00'],
    ],
    tableHeaders: ['Description', 'Scope', 'Amount'],
    tableRows: [
      ['Common utility closet valve & seal maintenance', 'Sample property — Property Level', '$150.00'],
      ['Invoice Total', '', '$150.00'],
    ],
    notes: [
      'Attach this PDF to the existing MC-101 bill record without creating a duplicate bill or changing amounts/payments.',
    ],
  },

  // ACCOUNTS RECEIVABLE
  {
    id: 'src-ar02-check-1089',
    taskId: 'AR-02',
    fileName: 'TRAINING-05-Check-Stub-1089.pdf',
    label: 'TRAINING-05 Final Check Stub #1089 ($450.00)',
    description: 'Fictional check stub for the final $450.00 November payment on TRAINING-05 dated Nov 20.',
    purpose: 'Source check stub for applying final AR payment to clear TRAINING-05 balance',
    scenarioVersion: '1.0.0',
    docCategory: 'RESIDENT CHECK STUB',
    title: 'Resident Rent Check Stub — #1089',
    subtitle: 'Sample property / Unit TRAINING-05 — Final November Payment',
    metaRows: [
      ['Check Date', '11/20/2026'],
      ['Check Number', '1089'],
      ['Payer', 'Practice tenant (Sandbox Training Five)'],
      ['Property / Unit', 'Sample property — TRAINING-05'],
      ['Payment Method', 'Check'],
      ['Amount Received', '$450.00'],
      ['Memo', 'Final balance for November 2026 rent'],
    ],
    notes: ['Apply to open November 2026 rent charge on TRAINING-05 without altering the prior $750 receipt.'],
  },
  {
    id: 'src-ar03-allocation-notice',
    taskId: 'AR-03',
    fileName: 'Unit-B-Payment-Allocation-Notice-Nov08.pdf',
    label: 'Unit B Payment Allocation Notice ($500.00)',
    description: 'Fictional check & allocation instruction applying $300 to October and $200 to November.',
    purpose: 'Explicit multi-month AR charge allocation instructions for Unit B',
    scenarioVersion: '1.0.0',
    docCategory: 'PAYMENT ALLOCATION NOTICE',
    title: 'Tenant Payment & Allocation Instruction — Check #2215',
    subtitle: 'Sample property / Unit B (Sample lease B)',
    metaRows: [
      ['Payment Date', '11/08/2026'],
      ['Check Number', '2215'],
      ['Property / Unit', 'Sample property — Unit B'],
      ['Payment Method', 'Check'],
      ['Total Payment', '$500.00'],
    ],
    tableHeaders: ['Target Charge', 'Charge Date', 'Required Allocation'],
    tableRows: [
      ['October 2026 Rent Income (Balance $300.00)', '10/01/2026', '$300.00'],
      ['November 2026 Rent Income (Balance $1,150.00)', '11/01/2026', '$200.00'],
      ['TOTAL ALLOCATED', '', '$500.00'],
    ],
    notes: [
      'Record as ONE $500.00 payment with explicit charge-level allocations ($300 Oct, $200 Nov).',
    ],
  },
  {
    id: 'src-ar05-remittance-claim',
    taskId: 'AR-05',
    fileName: 'TRAINING-05-Resident-Remittance-Claim.pdf',
    label: 'Resident Remittance Claim Notice (TRAINING-05)',
    description: 'Fictional tenant inquiry claiming full $1,200 November rent was paid without bank proof.',
    purpose: 'Client dispute notice for investigating AR remittance discrepancy',
    scenarioVersion: '1.0.0',
    docCategory: 'RESIDENT INQUIRY NOTICE',
    title: 'Resident Balance Inquiry — Sample property TRAINING-05',
    subtitle: 'Received November 24, 2026',
    metaRows: [
      ['Resident', 'Practice tenant (Sandbox Training Five)'],
      ['Property / Unit', 'Sample property — TRAINING-05'],
      ['Claimed Total Paid', '$1,200.00 for November 2026 rent'],
      ['Supporting Proof Attached', 'None provided'],
    ],
    notes: [
      'Resident wrote: "I believe I paid my full $1,200 November rent already. Please clear my balance."',
      'Compare against the actual lease ledger before taking any action.',
    ],
  },
  {
    id: 'src-ar08-check-4418',
    taskId: 'AR-08',
    fileName: 'Check-4418-Lease-Reference-Unit-B.pdf',
    label: 'Check #4418 ($400.00 — Unique Lease Ref Unit B)',
    description: 'Fictional check from Morgan Carter referencing Unit B / lease-b when two Carters owe $600.',
    purpose: 'Source check proving unique lease identity between same-surname tenants',
    scenarioVersion: '1.0.0',
    docCategory: 'RESIDENT RENT CHECK',
    title: 'Check Copy — Check #4418 ($400.00)',
    subtitle: 'Includes Explicit Lease / Unit Reference',
    metaRows: [
      ['Check Date', '11/16/2026'],
      ['Check Number', '4418'],
      ['Payer', 'Morgan Carter [TRAINING]'],
      ['Property / Unit', 'Sample property — Unit B'],
      ['Lease Reference', 'lease-b (Sample lease B)'],
      ['Payment Method', 'Check'],
      ['Amount', '$400.00'],
      ['Memo', 'Nov rent — Unit B / lease-b'],
    ],
    notes: [
      'Note: Both Unit A (Alex Carter) and Unit B (Morgan Carter) share the surname Carter and owe $600.00.',
      'Use the unique lease/unit reference on this check — never guess by surname.',
    ],
  },

  // ACCOUNTS PAYABLE
  {
    id: 'src-ap01-approval-mc101',
    taskId: 'AP-01',
    fileName: 'Pam-Payment-Approval-MC-101.pdf',
    label: 'Pam Payment Approval — MC-101 ($150.00)',
    description: 'Fictional approval memo authorizing a $150 manual check on Nov 12 for MC-101 only.',
    purpose: 'Payment authorization for approved single-bill manual check',
    scenarioVersion: '1.0.0',
    docCategory: 'PAYMENT AUTHORIZATION',
    title: 'Owner / Manager Payment Approval — November 12, 2026',
    subtitle: 'Approved for MC-101 ONLY',
    metaRows: [
      ['Approved By', 'Pam (Accounting Supervisor — Training)'],
      ['Payment Date', '11/12/2026'],
      ['Payment Bank Account', 'Rent account'],
      ['Vendor', 'Sample vendor'],
      ['Approved Bill', 'MC-101 — $150.00 (Pay in full)'],
      ['Excluded / Hold Bill', 'MC-102 — $75.00 (DO NOT PAY)'],
    ],
    notes: ['Issue a $150.00 manual check for MC-101 on 11/12/2026 and leave MC-102 unpaid.'],
  },
  {
    id: 'src-ap02-partial-mc101',
    taskId: 'AP-02',
    fileName: 'Pam-Partial-Payment-Approval-MC-101.pdf',
    label: 'Pam Partial Payment Approval — MC-101 ($50.00)',
    description: 'Fictional approval memo authorizing a $50 partial manual check on Nov 12 for MC-101.',
    purpose: 'Payment authorization for partial vendor bill payment',
    scenarioVersion: '1.0.0',
    docCategory: 'PARTIAL PAYMENT AUTHORIZATION',
    title: 'Partial Payment Approval — Invoice #MC-101',
    subtitle: 'Authorized Amount: $50.00 of $150.00 Original Bill',
    metaRows: [
      ['Approved By', 'Pam (Accounting Supervisor — Training)'],
      ['Payment Date', '11/12/2026'],
      ['Payment Bank Account', 'Rent account'],
      ['Vendor', 'Sample vendor'],
      ['Bill Reference', 'MC-101 ($150.00 original)'],
      ['Authorized Partial Payment', '$50.00'],
    ],
    notes: ['Do not pay the full $150.00 yet. Record exactly $50.00 on 11/12/2026.'],
  },
  {
    id: 'src-ap03-final-mc101',
    taskId: 'AP-03',
    fileName: 'Pam-Final-Payment-Approval-MC-101.pdf',
    label: 'Pam Final Payment Approval — MC-101 ($100.00)',
    description: 'Fictional approval memo authorizing the remaining $100 final check on Nov 26 for MC-101.',
    purpose: 'Payment authorization for final settlement after prior partial payment',
    scenarioVersion: '1.0.0',
    docCategory: 'FINAL PAYMENT AUTHORIZATION',
    title: 'Final Settlement Approval — Invoice #MC-101',
    subtitle: 'Authorized Remaining Balance: $100.00 on November 26, 2026',
    metaRows: [
      ['Approved By', 'Pam (Accounting Supervisor — Training)'],
      ['Payment Date', '11/26/2026'],
      ['Payment Bank Account', 'Rent account'],
      ['Vendor', 'Sample vendor'],
      ['Bill Reference', 'MC-101 ($150.00 original; $50.00 paid 11/12/2026)'],
      ['Authorized Final Payment', '$100.00'],
    ],
    notes: ['Preserve the prior 11/12/2026 $50.00 payment record so historical aging before 11/26 still reflects $100.00 open.'],
  },
  {
    id: 'src-ap04-prep-cc201',
    taskId: 'AP-04',
    fileName: 'CC-201-Approval-Prep-Memo.pdf',
    label: 'Approval Preparation Request — CC-201 ($90.00)',
    description: 'Fictional memo requesting payment preparation for CC-201 while stopping before issuing.',
    purpose: 'Preparation instruction for AP-04 payment proposal without payment release',
    scenarioVersion: '1.0.0',
    docCategory: 'PAYMENT PREPARATION REQUEST',
    title: 'Payment Approval Preparation — Invoice #CC-201',
    subtitle: 'Prepare for Pam Review — DO NOT ISSUE CHECK',
    metaRows: [
      ['Requested By', 'Pam (Accounting Supervisor — Training)'],
      ['Property', 'Cedar Court [TRAINING]'],
      ['Vendor', 'Sample vendor'],
      ['Bill Reference', 'CC-201'],
      ['Proposed Amount', '$90.00'],
      ['Proposed Bank Account', 'Trust account (or Rent account per selection)'],
      ['Proposed Pay Date', '11/30/2026'],
    ],
    notes: [
      'Use Pay Bills by Check -> Prepare payment -> Save proposal for approval (no payment).',
      'Do NOT click Confirm payment or create any bank transaction.',
    ],
  },
  {
    id: 'src-ap05-schedule',
    taskId: 'AP-05',
    fileName: 'Nov-27-Approved-Payment-Schedule.pdf',
    label: 'Nov 27 Approved Payment Schedule ($225.00)',
    description: 'Fictional payment schedule approving MC-101 ($150) and MC-102 ($75) while excluding CC-201.',
    purpose: 'Multi-bill selective payment schedule for AP-05',
    scenarioVersion: '1.0.0',
    docCategory: 'APPROVED PAYMENT SCHEDULE',
    title: 'Approved Vendor Payment Schedule — November 27, 2026',
    subtitle: 'Bank Account: Rent account — Pay Approved Invoices Only',
    metaRows: [
      ['Approved By', 'Pam (Accounting Supervisor — Training)'],
      ['Payment Date', '11/27/2026'],
      ['Payment Bank Account', 'Rent account'],
      ['Total Approved Disbursement', '$225.00'],
    ],
    tableHeaders: ['Bill Ref', 'Vendor', 'Property', 'Amount', 'Approval Status'],
    tableRows: [
      ['MC-101', 'Sample vendor', 'Sample property', '$150.00', 'APPROVED'],
      ['MC-102', 'Sample vendor', 'Sample property', '$75.00', 'APPROVED'],
      ['CC-201', 'Sample vendor', 'Cedar Court [TRAINING]', '$90.00', 'NOT APPROVED — HOLD'],
      ['APPROVED TOTAL', '', '', '$225.00', ''],
    ],
    notes: ['Pay ONLY MC-101 and MC-102 on 11/27/2026. Leave CC-201 completely untouched.'],
  },
  {
    id: 'src-ap06-overpay-request',
    taskId: 'AP-06',
    fileName: 'Sample-Vendor-Balance-Request-MC-101.pdf',
    label: 'Vendor Balance Request — MC-101 ($150.00 Requested)',
    description: 'Fictional vendor request asking for full $150 payment despite $50 already paid.',
    purpose: 'Excessive vendor payment request for overpayment-risk identification',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR REMITTANCE REQUEST',
    title: 'Sample vendor — Remittance Request for MC-101',
    subtitle: 'Requested Amount: $150.00',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Reference', 'MC-101'],
      ['Original Invoice Amount', '$150.00'],
      ['Amount Requested by Vendor', '$150.00'],
      ['Vendor Note', 'Please remit $150.00 for invoice MC-101 at your earliest convenience.'],
    ],
    notes: [
      'Verify actual payment history on MC-101 before issuing any check.',
      'Do not issue even a partial payment without corrected authorization from Pam.',
    ],
  },
  {
    id: 'src-ap07-dispute-mc101',
    taskId: 'AP-07',
    fileName: 'Sample-Vendor-Dispute-Notice-MC-101.pdf',
    label: 'Vendor Past-Due Dispute Notice — MC-101',
    description: 'Fictional vendor notice claiming MC-101 ($150.00) is unpaid despite Nov 12 manual check.',
    purpose: 'Vendor dispute notice for payment-history and bank-register investigation',
    scenarioVersion: '1.0.0',
    docCategory: 'VENDOR DISPUTE NOTICE',
    title: 'Sample vendor — Past-Due Inquiry on Invoice #MC-101',
    subtitle: 'Vendor Claims $150.00 Unpaid',
    metaRows: [
      ['Vendor', 'Sample vendor'],
      ['Invoice Reference', 'MC-101'],
      ['Disputed Amount', '$150.00'],
      ['Notice Date', '11/28/2026'],
    ],
    notes: [
      'Vendor wrote: "Our records still show invoice MC-101 ($150.00) unpaid. Please confirm payment details or issue a check."',
      'Inspect Bills and the Bank Register to confirm paid date, check reference, and linked bank entry.',
    ],
  },
  {
    id: 'src-ap08-nov30-summary',
    taskId: 'AP-08',
    fileName: 'Sample-Vendor-Nov30-Invoice-Summary.pdf',
    label: 'Nov 30 Vendor Approval Review Request',
    description: 'Fictional Pam request asking which Sample vendor bills remain open as of Nov 30, 2026.',
    purpose: 'Scope brief for AP-08 open-bill review separating overdue vs current bills',
    scenarioVersion: '1.0.0',
    docCategory: 'APPROVAL REVIEW REQUEST',
    title: 'Month-End Approval Review — Sample vendor (As of 11/30/2026)',
    subtitle: 'Review Only — Do Not Pay Any Bills',
    metaRows: [
      ['Requested By', 'Pam (Accounting Supervisor — Training)'],
      ['Cutoff Date', '11/30/2026'],
      ['Target Vendor Scope', 'Sample vendor ONLY'],
      ['Exclude', 'Paid invoices and other vendors (e.g., Buildium)'],
    ],
    notes: [
      'Identify overdue vs current open bills for Sample vendor as of 11/30/2026 and report the open total.',
      'Do not record any bill payments.',
    ],
  },
];

async function renderBlueprintPdf(docSpec: GeneratedDocBlueprint): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(docSpec.title);
  pdfDoc.setAuthor('Buildium Training Sandbox');
  pdfDoc.setSubject(`Fictional Training Document — ${docSpec.taskId}`);
  pdfDoc.setCreationDate(FIXED_DATE);
  pdfDoc.setModificationDate(FIXED_DATE);

  const page = pdfDoc.addPage([612, 792]);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const margin = 48;
  let y = 748;

  // Top fictional training banner
  page.drawRectangle({
    x: margin,
    y: y - 22,
    width: 612 - margin * 2,
    height: 26,
    color: rgb(0.95, 0.96, 0.99),
    borderColor: rgb(0.68, 0.75, 0.88),
    borderWidth: 1,
  });
  page.drawText(
    'FICTIONAL TRAINING DOCUMENT — Newly Created for Buildium Training Sandbox (Not an Official Buildium Export)',
    {
      x: margin + 10,
      y: y - 13,
      size: 8.5,
      font: fontBold,
      color: rgb(0.16, 0.28, 0.52),
    }
  );
  y -= 44;

  // Category pill & task badge
  page.drawText(`${docSpec.docCategory}  |  TASK ${docSpec.taskId}  |  SCENARIO v${docSpec.scenarioVersion}`, {
    x: margin,
    y,
    size: 9,
    font: fontBold,
    color: rgb(0.08, 0.45, 0.34),
  });
  y -= 24;

  // Title & subtitle
  page.drawText(docSpec.title, {
    x: margin,
    y,
    size: 18,
    font: fontBold,
    color: rgb(0.1, 0.14, 0.2),
  });
  y -= 18;
  page.drawText(docSpec.subtitle, {
    x: margin,
    y,
    size: 11,
    font: fontRegular,
    color: rgb(0.32, 0.37, 0.45),
  });
  y -= 20;

  // Horizontal divider
  page.drawLine({
    start: { x: margin, y },
    end: { x: 612 - margin, y },
    thickness: 1.2,
    color: rgb(0.84, 0.87, 0.91),
  });
  y -= 22;

  // Metadata rows
  for (const [label, value] of docSpec.metaRows) {
    page.drawText(`${label}:`, {
      x: margin,
      y,
      size: 10,
      font: fontBold,
      color: rgb(0.22, 0.27, 0.35),
    });
    page.drawText(value, {
      x: margin + 165,
      y,
      size: 10,
      font: fontRegular,
      color: rgb(0.08, 0.11, 0.16),
    });
    y -= 18;
  }

  // Optional table
  if (docSpec.tableHeaders && docSpec.tableRows) {
    y -= 14;
    const tableWidth = 612 - margin * 2;
    const colCount = docSpec.tableHeaders.length;
    const colWidth = tableWidth / colCount;

    page.drawRectangle({
      x: margin,
      y: y - 16,
      width: tableWidth,
      height: 22,
      color: rgb(0.93, 0.95, 0.97),
    });
    docSpec.tableHeaders.forEach((header, idx) => {
      page.drawText(header, {
        x: margin + idx * colWidth + 6,
        y: y - 10,
        size: 9,
        font: fontBold,
        color: rgb(0.15, 0.2, 0.28),
      });
    });
    y -= 26;

    for (const row of docSpec.tableRows) {
      const isTotal = row[0].toUpperCase().includes('TOTAL');
      row.forEach((cell, idx) => {
        const clipped = cell.length > 34 ? `${cell.slice(0, 32)}…` : cell;
        page.drawText(clipped, {
          x: margin + idx * colWidth + 6,
          y: y - 4,
          size: 8.8,
          font: isTotal ? fontBold : fontRegular,
          color: rgb(0.1, 0.14, 0.2),
        });
      });
      y -= 18;
    }
  }

  // Notes section
  y -= 18;
  page.drawText('Document Notes', {
    x: margin,
    y,
    size: 10.5,
    font: fontBold,
    color: rgb(0.15, 0.2, 0.28),
  });
  y -= 16;
  for (const note of docSpec.notes) {
    page.drawText(`• ${note}`, {
      x: margin + 6,
      y,
      size: 9.2,
      font: fontRegular,
      color: rgb(0.25, 0.3, 0.38),
    });
    y -= 15;
  }

  // Footer
  page.drawLine({
    start: { x: margin, y: 62 },
    end: { x: 612 - margin, y: 62 },
    thickness: 0.75,
    color: rgb(0.84, 0.87, 0.91),
  });
  page.drawText(
    'Buildium Training Sandbox — Fictional training evidence only. No real bank account numbers, payment instructions, or PII.',
    {
      x: margin,
      y: 46,
      size: 8,
      font: fontRegular,
      color: rgb(0.45, 0.5, 0.58),
    }
  );

  return new Uint8Array(await pdfDoc.save());
}

function sha256Hex(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function csvEscape(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function main() {
  const root = process.cwd();

  // 1. Verify original EXP-01 CC-318.pdf is completely unmodified!
  const exp01Path = path.join(root, 'public/task-assets/EXP-01/CC-318.pdf');
  const exp01Bytes = new Uint8Array(fs.readFileSync(exp01Path));
  const exp01Sha = sha256Hex(exp01Bytes);
  if (exp01Bytes.byteLength !== EXP01_EXPECTED_SIZE || exp01Sha !== EXP01_EXPECTED_SHA256) {
    throw new Error(
      `CRITICAL: Original CC-318.pdf integrity check failed! Got ${exp01Bytes.byteLength} bytes, sha256=${exp01Sha}`
    );
  }

  interface ManifestEntry {
    id: string;
    taskId: string;
    fileName: string;
    mimeType: string;
    assetPath: string;
    sizeBytes: number;
    sha256: string;
    label: string;
    description: string;
    purpose: string;
    provenance: 'original-planning-kit' | 'authored-training-document';
    scenarioVersion: string;
  }

  const manifestEntries: ManifestEntry[] = [];

  for (const bp of DOC_BLUEPRINTS) {
    const dir = path.join(root, 'public/task-assets', bp.taskId);
    fs.mkdirSync(dir, { recursive: true });
    const bytes = await renderBlueprintPdf(bp);
    const outPath = path.join(dir, bp.fileName);
    fs.writeFileSync(outPath, bytes);
    const hash = sha256Hex(bytes);

    manifestEntries.push({
      id: bp.id,
      taskId: bp.taskId,
      fileName: bp.fileName,
      mimeType: 'application/pdf',
      assetPath: `/task-assets/${bp.taskId}/${bp.fileName}`,
      sizeBytes: bytes.byteLength,
      sha256: hash,
      label: bp.label,
      description: bp.description,
      purpose: bp.purpose,
      provenance: 'authored-training-document',
      scenarioVersion: bp.scenarioVersion,
    });
  }

  // Insert EXP-01 original entry right before EXP-02
  const exp02Idx = manifestEntries.findIndex((e) => e.taskId === 'EXP-02');
  const exp01Entry: ManifestEntry = {
    id: 'src-exp01-cc318',
    taskId: 'EXP-01',
    fileName: 'CC-318.pdf',
    mimeType: 'application/pdf',
    assetPath: '/task-assets/EXP-01/CC-318.pdf',
    sizeBytes: exp01Bytes.byteLength,
    sha256: exp01Sha,
    label: 'Vendor Invoice CC-318 (Original Planning Kit PDF)',
    description:
      'Original planning kit vendor invoice PDF for Cedar Court Unit 1 kitchen sink leak repair ($185.00). Preserved verbatim.',
    purpose: 'Original planning-kit vendor invoice for EXP-01 bill entry and attachment verification',
    provenance: 'original-planning-kit',
    scenarioVersion: '1.0.0',
  };
  manifestEntries.splice(exp02Idx, 0, exp01Entry);

  // 2. Write TypeScript manifest module
  const tsOut = `import type { TaskSourceArtifactSpec } from '../types/taskMode';

/**
 * Verified source-artifact manifest for all Phase 8A + Phase 8B accounting transaction tasks.
 *
 * Provenance policy:
 * - EXP-01/CC-318.pdf is the original unmodified planning-kit PDF (65,819 bytes).
 * - All remaining 26 PDFs are newly authored fictional training documents clearly labeled as
 *   Buildium Training Sandbox training evidence (not official Buildium exports), with zero
 *   real account numbers, payment instructions, PII, or private grading keys.
 *
 * Generated deterministically by scripts/generate-phase8b-assets.ts.
 */
export const PHASE8B_SOURCE_ARTIFACT_MANIFEST: TaskSourceArtifactSpec[] = ${JSON.stringify(
    manifestEntries,
    null,
    2
  )};

export function getSourceArtifactsForTask(taskId: string): TaskSourceArtifactSpec[] {
  return PHASE8B_SOURCE_ARTIFACT_MANIFEST.filter((doc) => doc.taskId === taskId);
}

export function getSourceArtifactById(id: string): TaskSourceArtifactSpec | undefined {
  return PHASE8B_SOURCE_ARTIFACT_MANIFEST.find((doc) => doc.id === id);
}
`;
  fs.writeFileSync(path.join(root, 'src/taskMode/sourceArtifactManifest.ts'), tsOut, 'utf8');

  // 3. Write CSV manifest under docs/
  const csvHeader = [
    'Task ID',
    'Filename',
    'Document Purpose',
    'Exact Size (Bytes)',
    'SHA-256',
    'Source Provenance',
    'Scenario Version',
    'Asset Path',
  ].join(',');
  const csvLines = manifestEntries.map((e) =>
    [
      csvEscape(e.taskId),
      csvEscape(e.fileName),
      csvEscape(e.purpose),
      csvEscape(e.sizeBytes),
      csvEscape(e.sha256),
      csvEscape(e.provenance),
      csvEscape(e.scenarioVersion),
      csvEscape(e.assetPath),
    ].join(',')
  );
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'docs/phase-08b-source-artifact-manifest.csv'),
    [csvHeader, ...csvLines].join('\n') + '\n',
    'utf8'
  );

  console.log(
    `Generated ${DOC_BLUEPRINTS.length} fictional Phase 8B PDFs + verified original EXP-01 CC-318.pdf (${manifestEntries.length} total manifest entries).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
