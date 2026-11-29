import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { Trip, RefuelBox } from '../../../shared/types';
import { DEFAULT_CATEGORIES } from '../../../shared/types/categories';
import { enrichTripsWithCosts } from '../../trips/services/tripMatchingService';
import { fetchTrips } from '../../../database/repositories/tripRepository';
import { fetchRefuels } from '../../../database/repositories/refuelRepository';
import { useAuth } from '../../auth/hooks/useAuth';
import { useMasterSync } from '../../sync/hooks/useMasterSync';
import { useReimbursements } from '../../reimbursements/hooks/useReimbursements';
import {
  deduplicateTrips,
  getTripFingerprint,
  mergeTripsWithPriority,
} from '../../trips/services/tripDeduplicator';

export function useAppController() {
  const { session, user, isLoading: loadingSession, signOut } = useAuth();
  const userId = user?.id;

  const {
    tripsSync,
    refuelsSync,
    triggerUnifiedSync,
    unifiedHasPending,
    unifiedSyncStatus,
  } = useMasterSync(userId);

  const {
    data: trips,
    setData: setTrips,
    addItem: addTripLocal,
    addBatchItems: addBatchTripsLocal,
    updateBatchItems: updateTripsBatchLocal,
    removeItems: removeTripsLocal,
    hasPendingChanges: hasPendingTrips,
  } = tripsSync;

  const {
    data: refuelBoxes,
    setData: setRefuelBoxes,
    addItem: addRefuelBoxLocal,
    updateItem: updateRefuelBoxLocal,
    hasPendingChanges: hasPendingRefuels,
  } = refuelsSync;

  const [categories] = useState(DEFAULT_CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedBoxId, setSelectedBoxId] = useState<string>('ALL');
  const [searchText, setSearchText] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [isManualModalOpen, setIsManualModalOpen] = useState<boolean>(false);
  const [isLoadingDb, setIsLoadingDb] = useState<boolean>(false);

  const latestSyncRef = useRef({
    trips,
    hasPendingTrips,
    hasPendingRefuels,
  });
  latestSyncRef.current = {
    trips,
    hasPendingTrips,
    hasPendingRefuels,
  };

  // Riconciliazione dati cloud -> locale all'avvio o al cambio utente
  useEffect(() => {
    if (!userId) {
      setTrips([]);
      setRefuelBoxes([]);
      return;
    }

    let isCancelled = false;

    async function loadDataFromCloud(currentUserId: string) {
      setIsLoadingDb(true);
      try {
        const [cloudTrips, cloudBoxes] = await Promise.all([
          fetchTrips(currentUserId),
          fetchRefuels(currentUserId),
        ]);

        if (isCancelled) return;

        const {
          trips: localTrips,
          hasPendingTrips: pendingTrips,
          hasPendingRefuels: pendingRefuels,
        } = latestSyncRef.current;

        const cleanCloudTrips = deduplicateTrips(cloudTrips);
        setTrips(
          pendingTrips ? mergeTripsWithPriority(cleanCloudTrips, localTrips) : cleanCloudTrips
        );

        if (!pendingRefuels) {
          setRefuelBoxes(cloudBoxes);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('[AppController] Errore caricamento dati da Supabase:', err);
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingDb(false);
        }
      }
    }

    void loadDataFromCloud(userId);

    return () => {
      isCancelled = true;
    };
  }, [userId, setTrips, setRefuelBoxes]);

  const enrichedTrips = useMemo(
    () => enrichTripsWithCosts(trips, refuelBoxes),
    [trips, refuelBoxes]
  );

  const uniqueCategories = useMemo(() => {
    const set = new Set(trips.map((t) => t.category));
    return Array.from(set);
  }, [trips]);

  const filteredTrips = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    const startTs = startDate ? new Date(`${startDate}T00:00:00`).getTime() : null;
    const endTs = endDate ? new Date(`${endDate}T23:59:59.999`).getTime() : null;

    return enrichedTrips.filter((trip) => {
      if (selectedCategory !== 'ALL' && trip.category !== selectedCategory) return false;
      if (selectedBoxId !== 'ALL') {
        const linkedBoxId = trip.refuel_box_id || trip.matchedRefuelBox?.id;
        if (linkedBoxId !== selectedBoxId) return false;
      }
      if (query) {
        const haystack = `${trip.notes ?? ''} ${trip.departure_address ?? ''} ${
          trip.arrival_address ?? ''
        }`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      const tripTime = new Date(trip.departure_time).getTime();
      if (startTs !== null && tripTime < startTs) return false;
      if (endTs !== null && tripTime > endTs) return false;
      return true;
    });
  }, [enrichedTrips, selectedCategory, selectedBoxId, searchText, startDate, endDate]);

  const hasActiveFilters = useMemo(
    () =>
      selectedCategory !== 'ALL' ||
      selectedBoxId !== 'ALL' ||
      searchText.trim() !== '' ||
      startDate !== '' ||
      endDate !== '',
    [selectedCategory, selectedBoxId, searchText, startDate, endDate]
  );

  const {
    summary: reimbursementSummary,
    filteredPendingSummary: filteredReimbursementSummary,
    reimburseSingleTrip,
    reimburseSelectedTrips,
    reimburseFromDate,
    reimburseUpToDate,
    reimburseFilteredPeriod,
  } = useReimbursements({
    rawTrips: trips,
    enrichedTrips,
    filteredTrips,
    onUpdateTripsBatch: updateTripsBatchLocal,
  });

  const { totalCost, totalKm } = useMemo(
    () =>
      filteredTrips.reduce(
        (acc, trip) => {
          acc.totalCost += trip.calculated_cost ?? trip.cost ?? 0;
          acc.totalKm += trip.distance_km || 0;
          return acc;
        },
        { totalCost: 0, totalKm: 0 }
      ),
    [filteredTrips]
  );

  const handleImportParsed = useCallback(
    (parsedTrips: Trip[]) => {
      const existingFingerprints = new Set(trips.map(getTripFingerprint));
      const uniqueBatch = deduplicateTrips(parsedTrips).filter(
        (t) => !existingFingerprints.has(getTripFingerprint(t))
      );
      if (uniqueBatch.length > 0) {
        addBatchTripsLocal(uniqueBatch);
      }
    },
    [trips, addBatchTripsLocal]
  );

  const handleAddManualTrip = useCallback(
    (newTrip: Trip) => {
      const exists = trips.some(
        (t) => getTripFingerprint(t) === getTripFingerprint(newTrip)
      );
      if (!exists) {
        addTripLocal(newTrip);
      }
      setIsManualModalOpen(false);
    },
    [trips, addTripLocal]
  );

  const handleAddRefuelBox = useCallback(
    (newBox: RefuelBox) => {
      addRefuelBoxLocal(newBox);
    },
    [addRefuelBoxLocal]
  );

  const handleUpdateRefuelBox = useCallback(
    (updatedBox: RefuelBox) => {
      updateRefuelBoxLocal(updatedBox);
    },
    [updateRefuelBoxLocal]
  );

  const handleDeleteMultiple = useCallback(
    (tripIdsToDelete: string[]) => {
      removeTripsLocal(tripIdsToDelete);
    },
    [removeTripsLocal]
  );

  return {
    session,
    user,
    loadingSession,
    signOut,
    trips,
    enrichedTrips,
    refuelBoxes,
    categories,
    selectedCategory,
    setSelectedCategory,
    selectedBoxId,
    setSelectedBoxId,
    searchText,
    setSearchText,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    hasActiveFilters,
    isManualModalOpen,
    setIsManualModalOpen,
    isLoadingDb,
    uniqueCategories,
    filteredTrips,
    totalCost,
    totalKm,
    syncStatus: unifiedSyncStatus,
    hasPendingChanges: unifiedHasPending,
    triggerManualSync: triggerUnifiedSync,
    reimbursementSummary,
    filteredReimbursementSummary,
    reimburseSingleTrip,
    reimburseSelectedTrips,
    reimburseFromDate,
    reimburseUpToDate,
    reimburseFilteredPeriod,
    handleImportParsed,
    handleAddManualTrip,
    handleAddRefuelBox,
    handleUpdateRefuelBox,
    handleDeleteMultiple,
  };
}