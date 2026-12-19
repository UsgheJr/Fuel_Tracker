import type { EnrichedTrip } from '../../trips/services/tripMatchingService';

export interface ReimbursementSummary {
  pendingAmount: number;
  pendingTripsCount: number;
}

export interface DateRangeReimbursement {
  amount: number;
  count: number;
}

const WORK_CATEGORY_NORMALIZED = 'lavoro';
const START_OF_DAY_SUFFIX = 'T00:00:00.000';
const END_OF_DAY_SUFFIX = 'T23:59:59.999';

function roundToCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function parseDayBoundary(dateStr: string, suffix: string): number | null {
  if (!dateStr) return null;
  const ts = new Date(`${dateStr}${suffix}`).getTime();
  return Number.isNaN(ts) ? null : ts;
}

function parseTripTime(departureTime: string): number | null {
  const ts = new Date(departureTime).getTime();
  return Number.isNaN(ts) ? null : ts;
}

export function isWorkTrip(trip: EnrichedTrip): boolean {
  return trip.category?.trim().toLowerCase() === WORK_CATEGORY_NORMALIZED;
}

export function isReimbursableTrip(trip: EnrichedTrip): boolean {
  return Boolean(trip.is_reimbursable) || isWorkTrip(trip);
}

export function isPendingReimbursement(trip: EnrichedTrip): boolean {
  return isReimbursableTrip(trip) && !trip.is_reimbursed;
}

export function getTripReimbursementAmount(trip: EnrichedTrip): number {
  const rawAmount = trip.calculated_cost ?? trip.cost ?? 0;
  return Number.isFinite(rawAmount) ? rawAmount : 0;
}

export function isTripOnOrAfterDate(trip: EnrichedTrip, fromDateStr: string): boolean {
  const startTime = parseDayBoundary(fromDateStr, START_OF_DAY_SUFFIX);
  const tripTime = parseTripTime(trip.departure_time);
  if (startTime === null || tripTime === null) return false;
  return tripTime >= startTime;
}

export function isTripOnOrBeforeDate(trip: EnrichedTrip, cutoffDateStr: string): boolean {
  const endTime = parseDayBoundary(cutoffDateStr, END_OF_DAY_SUFFIX);
  const tripTime = parseTripTime(trip.departure_time);
  if (endTime === null || tripTime === null) return false;
  return tripTime <= endTime;
}

function aggregatePendingTrips(
  trips: EnrichedTrip[],
  predicate?: (trip: EnrichedTrip) => boolean
): DateRangeReimbursement {
  let rawTotal = 0;
  let count = 0;

  for (const trip of trips) {
    if (!isPendingReimbursement(trip)) continue;
    if (predicate && !predicate(trip)) continue;

    rawTotal += getTripReimbursementAmount(trip);
    count += 1;
  }

  return {
    amount: roundToCents(rawTotal),
    count,
  };
}

export function calculateReimbursementSummary(trips: EnrichedTrip[]): ReimbursementSummary {
  const { amount, count } = aggregatePendingTrips(trips);
  return {
    pendingAmount: amount,
    pendingTripsCount: count,
  };
}

export function calculatePendingFromDate(
  trips: EnrichedTrip[],
  fromDateStr: string
): DateRangeReimbursement {
  if (!fromDateStr) return { amount: 0, count: 0 };
  return aggregatePendingTrips(trips, (trip) => isTripOnOrAfterDate(trip, fromDateStr));
}

export function calculatePendingUpToDate(
  trips: EnrichedTrip[],
  cutoffDateStr: string
): DateRangeReimbursement {
  if (!cutoffDateStr) return { amount: 0, count: 0 };
  return aggregatePendingTrips(trips, (trip) => isTripOnOrBeforeDate(trip, cutoffDateStr));
}