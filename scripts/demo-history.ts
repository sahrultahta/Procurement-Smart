/**
 * Six months of fictional purchases for the demo database (scripts/demo-db.ts runs it after the seed).
 *
 * Every document is made with the real commands, so totals, approvals, and rules are the
 * application's own. Then its dates are moved back, as the owner and with the guard triggers off,
 * which is why this refuses any database but the local demo one.
 */
import pg from 'pg';
import { DEMO_DATABASE, isLocal } from './lib/demo-database.ts';

const appUrl = process.env.DATABASE_URL ?? '';
const ownerUrl = process.env.DATABASE_MIGRATION_URL ?? '';
for (const url of [appUrl, ownerUrl]) {
  if (!url || !isLocal(url) || new URL(url).pathname !== `/${DEMO_DATABASE}`) {
    console.error(`Only for the local database ${DEMO_DATABASE}. Use "npm run demo:db".`);
    process.exit(1);
  }
}

const { findUserIdByEmail } = await import('@/modules/identity/infrastructure/identity-repository');
const { provisionUser, provisionUserInput, resolveActor } = await import('@/modules/identity');
const { createRequestContext } = await import('@/shared/application/context');
const { closeDb, getDb } = await import('@/shared/db/client');
const { runCommand, runQuery } = await import('@/shared/application/runner');
const { getSettings, updateOrganizationSettings } = await import('@/modules/organization');
const { createSupplier, reviewSupplier } = await import('@/modules/suppliers');
const { createRequisition, getRequisition, submitRequisition } = await import('@/modules/requisitions');
const { decideApproval } = await import('@/server/approvals');
const { createPurchaseOrder, getPurchaseOrder, issuePurchaseOrder, purchaseOrderFormOptions, submitPurchaseOrder } = await import('@/modules/purchasing');
const { createGoodsReceipt, goodsReceiptFormOptions, postGoodsReceipt } = await import('@/modules/receiving');

type Outcome<T> = { ok: true; data: T } | { ok: false; error: { message: string } };
function must<T>(what: string, result: Outcome<T>): T {
  if (!result.ok) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}

// The same purchases on every run (mulberry32).
let state = 20260704;
function random(): number {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;

const PEOPLE = [
  { email: 'tomi.requester', name: 'Tomi Requester', department: 'WH', role: 'requester' },
  { email: 'nina.requester', name: 'Nina Requester', department: 'FIN', role: 'requester' },
  { email: 'maya.approver', name: 'Maya Approver', department: 'WH', role: 'approver' },
  { email: 'omar.approver', name: 'Omar Approver', department: 'FIN', role: 'approver' },
];
const REQUESTERS = [
  { email: 'rina.requester', approver: 'bayu.approver' },
  { email: 'tomi.requester', approver: 'maya.approver' },
  { email: 'nina.requester', approver: 'omar.approver' },
] as const;

const SUPPLIERS = ['Northwind Power Systems Demo', 'Blue Harbor Cooling Example', 'Meridian Fleet Services Sample', 'Cedar Network Hardware Demo'];

type Item = { title: string; supplier: string; lines: [description: string, uom: string, price: number, min: number, max: number][]; requester?: number };
const CATALOGUE: Item[] = [
  { title: 'Generator service parts', supplier: SUPPLIERS[0] as string, requester: 1, lines: [['Starter battery, 12 V', 'pcs', 215, 2, 6], ['Fuel filter kit', 'kit', 48.5, 4, 12]] },
  { title: 'UPS battery replacement', supplier: SUPPLIERS[0] as string, requester: 0, lines: [['UPS battery module', 'pcs', 389, 4, 12]] },
  { title: 'Chiller maintenance', supplier: SUPPLIERS[1] as string, requester: 0, lines: [['Quarterly chiller service', 'visit', 1850, 1, 2], ['Refrigerant, R410A', 'kg', 32.75, 10, 30]] },
  { title: 'Server room cooling filters', supplier: SUPPLIERS[1] as string, requester: 0, lines: [['Air filter panel', 'pcs', 64, 8, 24]] },
  { title: 'Delivery van servicing', supplier: SUPPLIERS[2] as string, requester: 1, lines: [['Scheduled van service', 'van', 420, 2, 5], ['Tyre, all season', 'pcs', 138, 4, 8]] },
  { title: 'Forklift inspection', supplier: SUPPLIERS[2] as string, requester: 1, lines: [['Annual forklift inspection', 'unit', 560, 2, 4]] },
  { title: 'Network switches', supplier: SUPPLIERS[3] as string, requester: 0, lines: [['48-port network switch', 'pcs', 1120, 1, 4], ['Fibre patch cable', 'pcs', 18.4, 20, 60]] },
  { title: 'Barcode scanners', supplier: SUPPLIERS[3] as string, requester: 1, lines: [['Handheld barcode scanner', 'pcs', 265, 4, 14]] },
  { title: 'Archive shelving', supplier: 'Sample Industrial Parts Co.', requester: 2, lines: [['Steel archive rack', 'pcs', 310, 3, 9]] },
  { title: 'Hydrant pump overhaul', supplier: 'Sample Industrial Parts Co.', requester: 1, lines: [['Pump seal set', 'set', 540, 2, 4], ['Pressure gauge', 'pcs', 88, 2, 6]] },
  { title: 'Laptops for month-end reporting', supplier: SUPPLIERS[3] as string, requester: 2, lines: [['Business laptop, 14 inch', 'pcs', 1240, 1, 4]] },
  { title: 'Fire extinguisher certification', supplier: 'Example Office Supplies Ltd', requester: 2, lines: [['Refill and certificate', 'unit', 57.5, 10, 28]] },
];

const DAY = 86_400_000;
const at = (daysAgo: number, hour: number) => {
  const d = new Date(Date.now() - daysAgo * DAY);
  d.setUTCHours(hour, between(0, 59), 0, 0);
  return d;
};
const later = (from: Date, hours: number) => new Date(from.getTime() + hours * 3_600_000);
const inPast = (d: Date) => (d.getTime() > Date.now() ? new Date() : d);
const day = (d: Date) => d.toISOString().slice(0, 10);

const db = getDb();
const owner = new pg.Client({ connectionString: ownerUrl });
await owner.connect();

try {
  const as = async (persona: string) => {
    const id = await findUserIdByEmail(db, `${persona}@example.com`);
    const actor = id ? await resolveActor(db, id) : null;
    if (!actor) throw new Error(`${persona} is missing`);
    return createRequestContext({ actor });
  };

  for (const p of PEOPLE) {
    const input = provisionUserInput.parse({
      email: `${p.email}@example.com`,
      name: p.name,
      departmentCode: p.department,
      roles: [{ role: p.role, departmentCode: p.role === 'approver' ? p.department : null }],
    });
    await db.transaction((tx) => provisionUser(tx, createRequestContext({ actor: null }), input, 'system:seed'));
  }
  const buyer = await as('dewi.procurement');
  const finance = await as('sari.finance');
  const receiver = await as('agus.receiver');
  const admin = await as('ada.admin');

  for (const [i, legalName] of SUPPLIERS.entries()) {
    const created = must(
      legalName,
      await runCommand(buyer, createSupplier, {
        legalName,
        taxId: `EX-2000-000${i + 1}`,
        email: `demo${i + 1}@example.com`,
        phone: `+1 555 011${i}`,
        addressLine1: `${400 + i} Example Park`,
        addressLine2: null,
        city: pick(['Springfield', 'Riverton', 'Lakeside']),
        region: null,
        postalCode: `0001${i}`,
        countryCode: 'US',
      }),
    );
    must(legalName, await runCommand(finance, reviewSupplier, { supplierId: created.supplierId, expectedVersion: 1, decision: 'approve', note: 'Fictional supplier' }));
  }

  // Direct orders up to 15,000, so the history needs no quotations; the seed's RFQs stay as they are.
  const settings = must('Settings', await runQuery(admin, getSettings, {}));
  must(
    'Settings',
    await runCommand(admin, updateOrganizationSettings, {
      orgName: settings.orgName,
      timezone: settings.timezone,
      currencyCode: settings.currencyCode,
      currencyScale: settings.currencyScale,
      rfqRequiredAbove: '15000',
      minQuotes: settings.minQuotes,
      poApprovalThreshold: '5000',
      poPriceTolerancePct: settings.poPriceTolerancePct,
      overReceiptTolerancePct: settings.overReceiptTolerancePct,
      expectedVersion: settings.version,
    }),
  );

  const tables = ['purchase_requisitions', 'approval_requests', 'approval_steps', 'purchase_orders', 'goods_receipts', 'audit_events'];
  const moves: { sql: string; values: unknown[] }[] = [];
  const move = (sql: string, ...values: unknown[]) => moves.push({ sql, values });
  const moveAudit = (entityId: string, when: Date) => move('UPDATE audit_events SET occurred_at = $2 WHERE entity_id = $1', entityId, when);
  const moveAction = (entityId: string, action: string, when: Date) => move('UPDATE audit_events SET occurred_at = $3 WHERE entity_id = $1 AND action = $2', entityId, action, when);

  const approve = async (contexts: Awaited<ReturnType<typeof as>>[], read: (context: Awaited<ReturnType<typeof as>>) => Promise<{ approvalRequestId: string; stepNo: number; requestVersion: number } | null>) => {
    for (const context of contexts) {
      const open = await read(context);
      if (open) must('Approval', await runCommand(context, decideApproval, { approvalRequestId: open.approvalRequestId, stepNo: open.stepNo, expectedVersion: open.requestVersion, decision: 'approve' }));
    }
  };

  // Oldest first: a few purchases a week, slowly growing. The last ones are still in progress.
  const starts: number[] = [];
  for (let ago = 182; ago > 1; ago -= between(2, 5)) starts.push(ago);
  let orders = 0;
  let receipts = 0;

  for (const ago of starts) {
    const item = pick(CATALOGUE);
    const who = REQUESTERS[item.requester ?? between(0, 2)] as (typeof REQUESTERS)[number];
    const requester = await as(who.email);
    const departmentApprover = await as(who.approver);
    const submittedAt = at(ago, between(1, 8));
    const lines = item.lines.map(([description, uom, price, min, max]) => ({ description, uom, estimatedUnitPrice: price.toFixed(2), quantity: String(between(min, max)) }));
    const pr = must(item.title, await runCommand(requester, createRequisition, { title: item.title, justification: 'Fictional demo purchase.', neededBy: day(new Date(Date.now() + 30 * DAY)), lines }));
    const submitted = must(item.title, await runCommand(requester, submitRequisition, { requisitionId: pr.requisitionId, expectedVersion: pr.version }));
    move('UPDATE purchase_requisitions SET created_at = $2, submitted_at = $3, updated_at = $3, needed_by = $4 WHERE id = $1', pr.requisitionId, later(submittedAt, -2), submittedAt, day(later(submittedAt, 24 * 30)));
    move('UPDATE approval_requests SET created_at = $2 WHERE id = $1', submitted.approvalRequestId, submittedAt);
    move("UPDATE approval_steps SET activated_at = $2 WHERE approval_request_id = $1 AND status <> 'waiting'", submitted.approvalRequestId, submittedAt);
    moveAudit(pr.requisitionId, submittedAt);
    moveAudit(submitted.approvalRequestId, submittedAt);
    // The newest requests, and one that nobody has picked up, still wait for a decision.
    if (ago <= 5 || (ago > 7 && ago <= 12 && random() < 0.4)) continue;

    await approve([departmentApprover, finance], async (context) => must('Requisition', await runQuery(context, getRequisition, { requisitionId: pr.requisitionId })).openDecision);
    const approvedAt = inPast(later(submittedAt, pick([3, 5, 8, 20, 26, 30, 49, 74])));
    move('UPDATE purchase_requisitions SET approved_at = $2, updated_at = $2 WHERE id = $1', pr.requisitionId, approvedAt);
    move('UPDATE approval_requests SET completed_at = $2 WHERE id = $1', submitted.approvalRequestId, approvedAt);
    move('UPDATE approval_steps SET decided_at = $2 WHERE approval_request_id = $1 AND decided_at IS NOT NULL', submitted.approvalRequestId, approvedAt);
    moveAction(pr.requisitionId, 'requisition.approved', approvedAt);
    moveAction(submitted.approvalRequestId, 'approval.decided', approvedAt);
    if (ago <= 8) continue;

    const options = must('Order options', await runQuery(buyer, purchaseOrderFormOptions, { requisitionId: pr.requisitionId }));
    const supplier = options.suppliers.find((s) => s.legalName === item.supplier);
    if (!supplier) throw new Error(`${item.supplier} is not selectable`);
    const po = must(
      'Order',
      await runCommand(buyer, createPurchaseOrder, {
        requisitionId: pr.requisitionId,
        supplierId: supplier.id,
        paymentTerms: 'Net 30',
        deliveryAddress: 'Receiving dock, 1 Example Plaza, Springfield',
        expectedDeliveryDate: day(new Date(Date.now() + 14 * DAY)),
        lines: options.lines.map((l) => ({ requisitionLineId: l.id, quantity: l.availableQty, unitPrice: l.estimatedUnitPrice, taxRatePct: '11' })),
      }),
    );
    must('Order submission', await runCommand(buyer, submitPurchaseOrder, { purchaseOrderId: po.purchaseOrderId, expectedVersion: po.version }));
    const readOrder = async (context = buyer) => must('Order', await runQuery(context, getPurchaseOrder, { purchaseOrderId: po.purchaseOrderId }));
    const orderedAt = inPast(later(approvedAt, between(4, 30)));
    const orderApprovedAt = inPast(later(orderedAt, between(1, 20)));
    const expected = later(orderedAt, 24 * between(9, 16));
    move('UPDATE purchase_orders SET created_at = $2, submitted_at = $2, updated_at = $3, expected_delivery_date = $4 WHERE id = $1', po.purchaseOrderId, orderedAt, orderApprovedAt, day(expected));
    move("UPDATE approval_requests SET created_at = $2 WHERE document_type = 'purchase_order' AND document_id = $1", po.purchaseOrderId, orderedAt);
    move("UPDATE approval_steps SET activated_at = $2 WHERE status <> 'waiting' AND approval_request_id IN (SELECT id FROM approval_requests WHERE document_id = $1)", po.purchaseOrderId, orderedAt);
    moveAudit(po.purchaseOrderId, orderedAt);
    orders++;

    await approve([departmentApprover, finance], async (context) => (await readOrder(context)).openDecision);
    move('UPDATE purchase_orders SET approved_at = $2 WHERE id = $1 AND approved_at IS NOT NULL', po.purchaseOrderId, orderApprovedAt);
    move("UPDATE approval_requests SET completed_at = $2 WHERE completed_at IS NOT NULL AND document_type = 'purchase_order' AND document_id = $1", po.purchaseOrderId, orderApprovedAt);
    move('UPDATE approval_steps SET decided_at = $2 WHERE decided_at IS NOT NULL AND approval_request_id IN (SELECT id FROM approval_requests WHERE document_id = $1)', po.purchaseOrderId, orderApprovedAt);
    const order = await readOrder();
    if (ago <= 11 || order.status !== 'approved') continue;

    must('Issue', await runCommand(buyer, issuePurchaseOrder, { purchaseOrderId: po.purchaseOrderId, expectedVersion: order.version }));
    const issuedAt = inPast(later(orderApprovedAt, between(1, 12)));
    move('UPDATE purchase_orders SET issued_at = $2, updated_at = $2 WHERE id = $1', po.purchaseOrderId, issuedAt);
    moveAction(po.purchaseOrderId, 'po.issued', issuedAt);

    // Most orders arrive around the expected date; a few of the recent ones are late or came in part.
    const deliveredAt = later(expected, 24 * between(-3, 2));
    const missing = ago < 60 && random() < 0.22;
    if (deliveredAt.getTime() > Date.now() || missing) continue;
    const partly = ago < 60 && random() < 0.25;
    const receiptOptions = must('Receipt options', await runQuery(receiver, goodsReceiptFormOptions, { purchaseOrderId: po.purchaseOrderId }));
    const quantities = receiptOptions.lines.map((l, i) => {
      const ordered = Number(lines[l.lineNo - 1]?.quantity ?? '1');
      return { purchaseOrderLineId: l.id, quantity: String(partly && i === 0 && ordered > 1 ? Math.floor(ordered / 2) : ordered), note: null };
    });
    const receipt = must(
      'Receipt',
      await runCommand(receiver, createGoodsReceipt, { purchaseOrderId: po.purchaseOrderId, receivedOn: receiptOptions.today, deliveryNoteRef: `DN-DEMO-${String(orders).padStart(4, '0')}`, notes: null, lines: quantities }),
    );
    must('Receipt posting', await runCommand(receiver, postGoodsReceipt, { goodsReceiptId: receipt.goodsReceiptId, expectedVersion: receipt.version }));
    const arrived = deliveredAt.getTime() < issuedAt.getTime() ? issuedAt : deliveredAt;
    move('UPDATE goods_receipts SET received_on = $2, created_at = $3, posted_at = $3, updated_at = $3 WHERE id = $1', receipt.goodsReceiptId, day(arrived), arrived);
    moveAudit(receipt.goodsReceiptId, arrived);
    moveAction(po.purchaseOrderId, 'po.receiptStatusChanged', arrived);
    receipts++;
  }

  await owner.query('BEGIN');
  for (const table of tables) await owner.query(`ALTER TABLE ${table} DISABLE TRIGGER USER`);
  for (const { sql, values } of moves) await owner.query(sql, values);
  for (const table of tables) await owner.query(`ALTER TABLE ${table} ENABLE TRIGGER USER`);
  await owner.query('COMMIT');
  console.log(`Demo history: ${starts.length} requisitions, ${orders} purchase orders, ${receipts} goods receipts over the last ${starts[0]} days.`);
} finally {
  await owner.end();
  await closeDb();
}
