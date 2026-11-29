import type { EnrichedTrip } from '../../trips/services/tripMatchingService';

export interface ReimbursementSummary {
  pendingAmount: number;
  pendingTripsCount: number;
}

export interface DateRangeReimbursement {
  amount: number;
  count: number;
}

export function isWorkTrip(trip: EnrichedTrip): boolean {
  return trip.category?.trim().toLowerCase() === 'lavoro';
}

export function isPendingReimbursement(trip: EnrichedTrip): boolean {
  return isWorkTrip(trip) && !trip.is_reimbursed;
}

export function getTripReimbursementAmount(trip: EnrichedTrip): number {
  return trip.calculated_cost ?? trip.cost ?? 0;
}

export function isTripOnOrAfterDate(trip: EnrichedTrip, fromDateStr: string): boolean {
  if (!fromDateStr) return false;
  const tripTime = new Date(trip.departure_time).getTime();
  const startTime = new Date(`${fromDateStr}T00:00:00.000`).getTime();
  return !Number.isNaN(tripTime) && !Number.isNaN(startTime) && tripTime >= startTime;
}

export function isTripOnOrBeforeDate(trip: EnrichedTrip, cutoffDateStr: string): boolean {
  if (!cutoffDateStr) return false;
  const tripTime = new Date(trip.departure_time).getTime();
  const endTime = new Date(`${cutoffDateStr}T23:59:59.999`).getTime();
  return !Number.isNaN(tripTime) && !Number.isNaN(endTime) && tripTime <= endTime;
}

export function calculateReimbursementSummary(trips: EnrichedTrip[]): ReimbursementSummary {
  let pendingAmount = 0;
  let pendingTripsCount = 0;

  for (const trip of trips) {
    if (!isPendingReimbursement(trip)) continue;
    pendingAmount += getTripReimbursementAmount(trip);
    pendingTripsCount += 1;
  }

  return {
    pendingAmount: Number(pendingAmount.toFixed(2)),
    pendingTripsCount,
  };
}

export function calculatePendingFromDate(
  trips: EnrichedTrip[],
  fromDateStr: string
): DateRangeReimbursement {
  if (!fromDateStr) return { amount: 0, count: 0 };

  let amount = 0;
  let count = 0;

  for (const trip of trips) {
    if (isPendingReimbursement(trip) && isTripOnOrAfterDate(trip, fromDateStr)) {
      amount += getTripReimbursementAmount(trip);
      count += 1;
    }
  }

  return {
    amount: Number(amount.toFixed(2)),
    count,
  };
}

export function calculatePendingUpToDate(
  trips: EnrichedTrip[],
  cutoffDateStr: string
): DateRangeReimbursement {
  if (!cutoffDateStr) return { amount: 0, count: 0 };

  let amount = 0;
  let count = 0;

  for (const trip of trips) {
    if (isPendingReimbursement(trip) && isTripOnOrBeforeDate(trip, cutoffDateStr)) {
      amount += getTripReimbursementAmount(trip);
      count += 1;
    }
  }

  return {
    amount: Number(amount.toFixed(2)),
    count,
  };
}