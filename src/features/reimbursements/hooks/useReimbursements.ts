import { useMemo, useCallback } from 'react';
import {
  calculateReimbursementSummary,
  isPendingReimbursement,
  isTripOnOrAfterDate,
  isTripOnOrBeforeDate,
} from '../services/reimbursementCalculator';
import type { Trip } from '../../../shared/types';
import type { EnrichedTrip } from '../../trips/services/tripMatchingService';

interface UseReimbursementsProps {
  rawTrips: Trip[];
  enrichedTrips: EnrichedTrip[];
  filteredTrips: EnrichedTrip[];
  onUpdateTripsBatch: (updatedTrips: Trip[]) => void;
}

export function useReimbursements({
  rawTrips,
  enrichedTrips,
  filteredTrips,
  onUpdateTripsBatch,
}: UseReimbursementsProps) {
  const summary = useMemo(
    () => calculateReimbursementSummary(enrichedTrips),
    [enrichedTrips]
  );

  const filteredPendingSummary = useMemo(
    () => calculateReimbursementSummary(filteredTrips),
    [filteredTrips]
  );

  const markTripIdsAsReimbursed = useCallback(
    (targetIds: Set<string>) => {
      if (targetIds.size === 0) return;
      const nowIso = new Date().toISOString();

      const tripsToUpdate = rawTrips
        .filter((t) => targetIds.has(t.id) && !t.is_reimbursed)
        .map((t) => ({
          ...t,
          is_reimbursed: true,
          reimbursed_at: nowIso,
        }));

      if (tripsToUpdate.length > 0) {
        onUpdateTripsBatch(tripsToUpdate);
      }
    },
    [rawTrips, onUpdateTripsBatch]
  );

  const collectPendingTripIds = useCallback(
    (
      sourceTrips: EnrichedTrip[],
      extraFilter?: (trip: EnrichedTrip) => boolean
    ): Set<string> => {
      const ids = new Set<string>();
      for (const trip of sourceTrips) {
        if (!isPendingReimbursement(trip)) continue;
        if (extraFilter && !extraFilter(trip)) continue;
        ids.add(trip.id);
      }
      return ids;
    },
    []
  );

  const reimburseSingleTrip = useCallback(
    (tripId: string) => {
      if (!tripId) return;
      markTripIdsAsReimbursed(new Set([tripId]));
    },
    [markTripIdsAsReimbursed]
  );

  const reimburseSelectedTrips = useCallback(
    (tripIds: string[]) => {
      if (tripIds.length === 0) return;
      const selectedSet = new Set(tripIds);
      const workPendingIds = collectPendingTripIds(enrichedTrips, (t) =>
        selectedSet.has(t.id)
      );
      markTripIdsAsReimbursed(workPendingIds);
    },
    [enrichedTrips, collectPendingTripIds, markTripIdsAsReimbursed]
  );

  const reimburseFromDate = useCallback(
    (fromDateStr: string) => {
      if (!fromDateStr) return;
      const ids = collectPendingTripIds(enrichedTrips, (t) =>
        isTripOnOrAfterDate(t, fromDateStr)
      );
      markTripIdsAsReimbursed(ids);
    },
    [enrichedTrips, collectPendingTripIds, markTripIdsAsReimbursed]
  );

  const reimburseUpToDate = useCallback(
    (cutoffDateStr: string) => {
      if (!cutoffDateStr) return;
      const ids = collectPendingTripIds(enrichedTrips, (t) =>
        isTripOnOrBeforeDate(t, cutoffDateStr)
      );
      markTripIdsAsReimbursed(ids);
    },
    [enrichedTrips, collectPendingTripIds, markTripIdsAsReimbursed]
  );

  const reimburseFilteredPeriod = useCallback(() => {
    const periodTripIds = collectPendingTripIds(filteredTrips);
    markTripIdsAsReimbursed(periodTripIds);
  }, [filteredTrips, collectPendingTripIds, markTripIdsAsReimbursed]);

  return {
    summary,
    filteredPendingSummary,
    reimburseSingleTrip,
    reimburseSelectedTrips,
    reimburseFromDate,
    reimburseUpToDate,
    reimburseFilteredPeriod,
  };
}