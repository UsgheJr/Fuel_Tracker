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

  const reimburseSingleTrip = useCallback(
    (tripId: string) => {
      markTripIdsAsReimbursed(new Set([tripId]));
    },
    [markTripIdsAsReimbursed]
  );

  const reimburseSelectedTrips = useCallback(
    (tripIds: string[]) => {
      const workPendingIds = new Set(
        enrichedTrips
          .filter((t) => tripIds.includes(t.id) && isPendingReimbursement(t))
          .map((t) => t.id)
      );
      markTripIdsAsReimbursed(workPendingIds);
    },
    [enrichedTrips, markTripIdsAsReimbursed]
  );

  const reimburseFromDate = useCallback(
    (fromDateStr: string) => {
      if (!fromDateStr) return;
      const ids = new Set(
        enrichedTrips
          .filter((t) => isPendingReimbursement(t) && isTripOnOrAfterDate(t, fromDateStr))
          .map((t) => t.id)
      );
      markTripIdsAsReimbursed(ids);
    },
    [enrichedTrips, markTripIdsAsReimbursed]
  );

  const reimburseUpToDate = useCallback(
    (cutoffDateStr: string) => {
      if (!cutoffDateStr) return;
      const ids = new Set(
        enrichedTrips
          .filter((t) => isPendingReimbursement(t) && isTripOnOrBeforeDate(t, cutoffDateStr))
          .map((t) => t.id)
      );
      markTripIdsAsReimbursed(ids);
    },
    [enrichedTrips, markTripIdsAsReimbursed]
  );

  const reimburseFilteredPeriod = useCallback(() => {
    const periodTripIds = new Set(
      filteredTrips.filter(isPendingReimbursement).map((t) => t.id)
    );
    markTripIdsAsReimbursed(periodTripIds);
  }, [filteredTrips, markTripIdsAsReimbursed]);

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