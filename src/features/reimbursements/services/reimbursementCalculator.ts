import type { EnrichedTrip } from '../../trips/services/tripMatchingService';

export interface ReimbursementSummary {
  pendingAmount: number;
  pendingTripsCount: number;
  pendingByBoxId: Map<string, { amount: number; count: number }>;
  unallocatedAmount: number;
  unallocatedTripsCount: number;
}

export function isWorkTrip(trip: EnrichedTrip): boolean {
  return trip.category?.trim().toLowerCase() === 'lavoro';
}

export function isPendingReimbursement(trip: EnrichedTrip): boolean {
  return isWorkTrip(trip) && !trip.is_reimbursed;
}

export function isTripOnOrBeforeDate(trip: EnrichedTrip, cutoffDateStr: string): boolean {
  if (!cutoffDateStr) return false;
  const tripTime = new Date(trip.departure_time).getTime();
  const cutoffEndTime = new Date(`${cutoffDateStr}T23:59:59.999`).getTime();
  return !Number.isNaN(tripTime) && !Number.isNaN(cutoffEndTime) && tripTime <= cutoffEndTime;
}

export function tripMatchesRefuelBox(trip: EnrichedTrip, boxId: string): boolean {
  if (trip.refuel_box_id === boxId || trip.matchedRefuelBox?.id === boxId) {
    return true;
  }
  return Boolean(trip.allocations?.some((a) => a.boxId === boxId && a.amount > 0));
}

function addToBoxMap(
  map: Map<string, { amount: number; count: number }>,
  boxId: string,
  amount: number
): void {
  if (amount <= 0) return;
  const current = map.get(boxId) ?? { amount: 0, count: 0 };
  map.set(boxId, {
    amount: current.amount + amount,
    count: current.count + 1,
  });
}

export function calculateReimbursementSummary(trips: EnrichedTrip[]): ReimbursementSummary {
  let pendingAmount = 0;
  let pendingTripsCount = 0;
  let unallocatedAmount = 0;
  let unallocatedTripsCount = 0;
  const pendingByBoxId = new Map<string, { amount: number; count: number }>();

  for (const trip of trips) {
    if (!isPendingReimbursement(trip)) continue;

    const cost = trip.calculated_cost ?? trip.cost ?? 0;
    pendingAmount += cost;
    pendingTripsCount += 1;

    const validAllocations = trip.allocations?.filter((a) => a.amount > 0) ?? [];

    if (validAllocations.length > 0) {
      let allocatedSum = 0;
      for (const alloc of validAllocations) {
        addToBoxMap(pendingByBoxId, alloc.boxId, alloc.amount);
        allocatedSum += alloc.amount;
      }
      // Eventuale residuo non coperto dai litri di nessun box
      const uncovered = Math.max(0, cost - allocatedSum);
      if (uncovered > 0.009) {
        unallocatedAmount += uncovered;
      }
    } else {
      const fallbackBoxId = trip.matchedRefuelBox?.id || trip.refuel_box_id;
      if (fallbackBoxId) {
        addToBoxMap(pendingByBoxId, fallbackBoxId, cost);
      } else {
        unallocatedAmount += cost;
        unallocatedTripsCount += 1;
      }
    }
  }

  for (const [boxId, val] of pendingByBoxId.entries()) {
    pendingByBoxId.set(boxId, {
      amount: Number(val.amount.toFixed(2)),
      count: val.count,
    });
  }

  return {
    pendingAmount: Number(pendingAmount.toFixed(2)),
    pendingTripsCount,
    pendingByBoxId,
    unallocatedAmount: Number(unallocatedAmount.toFixed(2)),
    unallocatedTripsCount,
  };
}

export function calculatePendingUpToDate(
  trips: EnrichedTrip[],
  cutoffDateStr: string
): { amount: number; count: number } {
  if (!cutoffDateStr) return { amount: 0, count: 0 };

  let amount = 0;
  let count = 0;

  for (const trip of trips) {
    if (isPendingReimbursement(trip) && isTripOnOrBeforeDate(trip, cutoffDateStr)) {
      amount += trip.calculated_cost ?? trip.cost ?? 0;
      count += 1;
    }
  }

  return {
    amount: Number(amount.toFixed(2)),
    count,
  };
}