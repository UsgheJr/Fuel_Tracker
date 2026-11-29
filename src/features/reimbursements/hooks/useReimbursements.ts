import { useMemo, useCallback } from 'react';
import {
  calculateReimbursementSummary,
  isPendingReimbursement,
  isTripOnOrBeforeDate,
  tripMatchesRefuelBox,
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

  // 1. Singolo Viaggio
  const reimburseSingleTrip = useCallback(
    (tripId: string) => {
      markTripIdsAsReimbursed(new Set([tripId]));
    },
    [markTripIdsAsReimbursed]
  );

  // 2. Multipla (selezione manuale da tabella)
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

  // 3. Intero Box Rifornimento (solo i viaggi lavoro non ancora rimborsati di quel box)
  const reimburseByRefuelBox = useCallback(
    (boxId: string) => {
      const boxTripIds = new Set(
        enrichedTrips
          .filter((t) => tripMatchesRefuelBox(t, boxId) && isPendingReimbursement(t))
          .map((t) => t.id)
      );
      markTripIdsAsReimbursed(boxTripIds);
    },
    [enrichedTrips, markTripIdsAsReimbursed]
  );

  // 4. Tutti i viaggi Lavoro fino a una data specifica (es. fino al 25 gennaio)
  const reimburseUpToDate = useCallback(
    (cutoffDateStr: string) => {
      if (!cutoffDateStr) return;
      const upToDateIds = new Set(
        enrichedTrips
          .filter((t) => isPendingReimbursement(t) && isTripOnOrBeforeDate(t, cutoffDateStr))
          .map((t) => t.id)
      );
      markTripIdsAsReimbursed(upToDateIds);
    },
    [enrichedTrips, markTripIdsAsReimbursed]
  );

  // 5. Intero Periodo / Filtri Attivi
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
    reimburseByRefuelBox,
    reimburseUpToDate,
    reimburseFilteredPeriod,
  };
}