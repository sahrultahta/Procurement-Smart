import 'server-only';
import { z } from 'zod';
import { defineQuery } from '@/shared/application/runner';
import { dec, toFixedScale } from '@/shared/decimal/decimal';
import { daysBefore, monthOf, monthsEndingWith, sameDayLastMonth } from '../domain/calendar';
import { readOrdersToIssue, readOrgSettings, readOrgToday, readReceivedValue, readSpendByMonth } from '../infrastructure/report-views';
import {
  computeApprovalAging,
  computeOpenPurchaseOrders,
  computePotentialSplitPurchases,
  computeRequisitionCycleTime,
  computeSpendByDepartment,
  computeSpendBySupplier,
} from './reports';

/*
 * The dashboard's figures (`report.view`). Each one is computed the way its report computes it, at
 * one moment (`asOf`), so the dashboard and the reports never disagree. Amounts are in the
 * organization's currency, which locks with the first document.
 */

/** Cycle time and split purchases look back this many days. */
export const OVERVIEW_LOOKBACK_DAYS = 90;
const TOP_ROWS = 5;

export type StageDto = { count: number; amount: string };
export type OverviewMonthDto = { month: string; poCount: number; total: string };
export type OverviewSpendDto = { id: string; name: string; poCount: number; total: string };
export type OverdueOrderDto = { purchaseOrderId: string; number: string; supplierName: string; expectedDeliveryDate: string; outstandingAmount: string };
export type OverviewDto = {
  asOf: string;
  today: string;
  /** First day of the oldest month shown. */
  from: string;
  currencyCode: string;
  currencyScale: number;
  /** Issued spend per month, oldest first; the last one is the current month so far. */
  months: OverviewMonthDto[];
  /** This month to today, and last month to the same day. */
  monthToDate: string;
  previousToDate: string;
  stages: { pendingApproval: StageDto; toIssue: StageDto; onOrder: StageDto; receivedThisMonth: StageDto };
  /** Whole days the oldest open approval step has waited; null when nothing waits. */
  oldestApprovalDays: number | null;
  medianCycleHours: string | null;
  cycleCount: number;
  overdueCount: number;
  overdueOrders: OverdueOrderDto[];
  suppliers: OverviewSpendDto[];
  departments: OverviewSpendDto[];
  splitGroupCount: number;
};
export const OVERVIEW_KEYS = [
  'asOf',
  'today',
  'from',
  'currencyCode',
  'currencyScale',
  'months',
  'monthToDate',
  'previousToDate',
  'stages',
  'oldestApprovalDays',
  'medianCycleHours',
  'cycleCount',
  'overdueCount',
  'overdueOrders',
  'suppliers',
  'departments',
  'splitGroupCount',
] as const;

export const reportOverview = defineQuery({
  name: 'report.overview',
  permission: 'report.view',
  input: z.strictObject({ months: z.number().int().min(2).max(12).default(6) }),
  handler: async (ctx, input): Promise<OverviewDto> => {
    const { tx, clock } = ctx;
    const now = clock.now();
    const { currencyCode, currencyScale } = await readOrgSettings(tx);
    const money = (value: string) => toFixedScale(dec(value), currencyScale);
    const sum = (values: string[]) => toFixedScale(values.reduce((total, value) => total.add(dec(value)), dec('0')), currencyScale);
    const today = await readOrgToday(tx, now);
    const thisMonth = monthOf(today);
    const shown = monthsEndingWith(today, input.months);
    const from = `${shown[0]}-01`;

    const byMonth = new Map((await readSpendByMonth(tx, currencyCode, from, today)).map((row) => [row.month, row]));
    const [previous] = await readSpendByMonth(tx, currencyCode, `${monthOf(today, -1)}-01`, sameDayLastMonth(today));

    const waiting = (await computeApprovalAging(ctx, { olderThanDays: 0 })).rows.filter((row) => row.currencyCode === currencyCode);
    const open = (await computeOpenPurchaseOrders(ctx, {})).rows.filter((row) => row.currencyCode === currencyCode);
    const overdue = open
      .flatMap((row) => (row.expectedDeliveryDate !== null && row.expectedDeliveryDate < today ? [{ ...row, expectedDeliveryDate: row.expectedDeliveryDate }] : []))
      .sort((a, b) => a.expectedDeliveryDate.localeCompare(b.expectedDeliveryDate) || a.number.localeCompare(b.number));
    const toIssue = await readOrdersToIssue(tx, currencyCode);
    const received = await readReceivedValue(tx, currencyCode, `${thisMonth}-01`, today);

    const range = { from, to: today, basis: 'issued' as const };
    const top = (rows: { id: string; name: string; currencyCode: string; poCount: number; total: string }[]) =>
      rows
        .filter((row) => row.currencyCode === currencyCode)
        .slice(0, TOP_ROWS)
        .map(({ id, name, poCount, total }) => ({ id, name, poCount, total }));
    const lookback = { from: daysBefore(today, OVERVIEW_LOOKBACK_DAYS), to: today };
    const cycle = await computeRequisitionCycleTime(ctx, lookback);
    const split = await computePotentialSplitPurchases(ctx, { ...lookback, windowDays: 30 });

    return {
      asOf: now.toISOString(),
      today,
      from,
      currencyCode,
      currencyScale,
      months: shown.map((month) => ({ month, poCount: byMonth.get(month)?.poCount ?? 0, total: money(byMonth.get(month)?.total ?? '0') })),
      monthToDate: money(byMonth.get(thisMonth)?.total ?? '0'),
      previousToDate: money(previous?.total ?? '0'),
      stages: {
        pendingApproval: { count: waiting.length, amount: sum(waiting.map((row) => row.amount)) },
        toIssue: { count: toIssue.count, amount: money(toIssue.amount) },
        onOrder: { count: open.length, amount: sum(open.map((row) => row.outstandingAmount)) },
        receivedThisMonth: { count: received.count, amount: money(received.amount) },
      },
      oldestApprovalDays: waiting[0]?.ageDays ?? null,
      medianCycleHours: cycle.medianHours,
      cycleCount: cycle.count,
      overdueCount: overdue.length,
      overdueOrders: overdue
        .slice(0, TOP_ROWS)
        .map(({ purchaseOrderId, number, supplierName, expectedDeliveryDate, outstandingAmount }) => ({ purchaseOrderId, number, supplierName, expectedDeliveryDate, outstandingAmount })),
      suppliers: top((await computeSpendBySupplier(ctx, range)).rows),
      departments: top((await computeSpendByDepartment(ctx, range)).rows),
      splitGroupCount: split.groups.length,
    };
  },
});
