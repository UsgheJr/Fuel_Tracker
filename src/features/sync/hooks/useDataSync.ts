import { useState, useCallback, useEffect, useRef } from 'react';
import { LocalStorageService } from '../../../shared/services/storage/localStorageService';
import { SyncService, type ValidTableName } from '../services/syncService';
import { SYNC_CONFIG } from '../constants/syncConfig';
import { useBrowserLifecycleSync } from './useBrowserLifecycleSync';
import type { PendingItem, SyncStatus } from '../../../shared/types/sync';

function upsertQueueItems<T extends { id: string }>(
  prevQueue: PendingItem<T>[],
  updatedItems: T[],
  now: number
): PendingItem<T>[] {
  const next = [...prevQueue];

  for (const updatedItem of updatedItems) {
    const existingIdx = next.findIndex(
      (q) => q.id === updatedItem.id && q.action !== 'DELETE'
    );
    if (existingIdx > -1) {
      next[existingIdx] = {
        ...next[existingIdx],
        payload: updatedItem,
        timestamp: now,
      };
    } else {
      next.push({
        id: updatedItem.id,
        payload: updatedItem,
        action: 'UPDATE',
        timestamp: now,
      });
    }
  }

  return next;
}

export const useDataSync = <T extends { id: string }>(
  tableName: ValidTableName,
  cacheKey: string,
  autoSyncEnabled: boolean = true
) => {
  const queueCacheKey = `${cacheKey}_queue`;

  const [data, setData] = useState<T[]>(
    () => LocalStorageService.get<T[]>(cacheKey) || []
  );

  const [pendingQueue, setPendingQueue] = useState<PendingItem<T>[]>(
    () => LocalStorageService.get<PendingItem<T>[]>(queueCacheKey) || []
  );

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const isSyncingRef = useRef(false);

  useEffect(() => {
    LocalStorageService.set(queueCacheKey, pendingQueue);
  }, [pendingQueue, queueCacheKey]);

  const setSyncedData = useCallback(
    (updater: T[] | ((prev: T[]) => T[])) => {
      setData((prev) => {
        const nextValue =
          typeof updater === 'function'
            ? (updater as (current: T[]) => T[])(prev)
            : updater;
        LocalStorageService.set(cacheKey, nextValue);
        return nextValue;
      });
    },
    [cacheKey]
  );

  const executeSync = useCallback(async () => {
    if (pendingQueue.length === 0 || isSyncingRef.current || !navigator.onLine) {
      return;
    }

    isSyncingRef.current = true;
    setSyncStatus('syncing');

    const snapshotToSync = [...pendingQueue];

    try {
      const { success } = await SyncService.syncPendingItems(
        tableName,
        snapshotToSync
      );

      if (success) {
        setSyncStatus('success');
        const syncedIds = new Set(snapshotToSync.map((item) => item.id));
        setPendingQueue((prev) =>
          prev.filter((item) => !syncedIds.has(item.id))
        );
        LocalStorageService.set(SYNC_CONFIG.LAST_SYNC_STORAGE_KEY, Date.now());
      } else {
        setSyncStatus('error');
      }
    } catch {
      setSyncStatus('error');
    } finally {
      isSyncingRef.current = false;
    }
  }, [pendingQueue, tableName]);

  // Trigger 1: Smart Batching (immediato sopra soglia CSV, altrimenti debounce)
  useEffect(() => {
    if (!autoSyncEnabled || pendingQueue.length === 0) return;

    if (pendingQueue.length >= SYNC_CONFIG.BATCH_SIZE_THRESHOLD) {
      void executeSync();
      return;
    }

    const timer = setTimeout(() => {
      void executeSync();
    }, SYNC_CONFIG.DEBOUNCE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [autoSyncEnabled, pendingQueue, executeSync]);

  // Trigger 2: Chiusura tab / Cambio app / Ritorno connessione
  useBrowserLifecycleSync({
    hasPending: autoSyncEnabled && pendingQueue.length > 0,
    onFlushRequired: executeSync,
  });

  const addItem = useCallback(
    (newItem: T) => {
      setSyncedData((prev) => [newItem, ...prev]);
      setPendingQueue((prev) => [
        ...prev,
        {
          id: newItem.id,
          payload: newItem,
          action: 'INSERT',
          timestamp: Date.now(),
        },
      ]);
    },
    [setSyncedData]
  );

  const addBatchItems = useCallback(
    (newItems: T[]) => {
      if (newItems.length === 0) return;
      const now = Date.now();
      setSyncedData((prev) => [...newItems, ...prev]);
      setPendingQueue((prev) => [
        ...prev,
        ...newItems.map((item) => ({
          id: item.id,
          payload: item,
          action: 'INSERT' as const,
          timestamp: now,
        })),
      ]);
    },
    [setSyncedData]
  );

  const removeItems = useCallback(
    (idsToRemove: string[]) => {
      if (idsToRemove.length === 0) return;
      const removeSet = new Set(idsToRemove);
      const now = Date.now();
      setSyncedData((prev) => prev.filter((item) => !removeSet.has(item.id)));
      setPendingQueue((prev) => [
        ...prev,
        ...idsToRemove.map((id) => ({
          id,
          payload: { id } as T,
          action: 'DELETE' as const,
          timestamp: now,
        })),
      ]);
    },
    [setSyncedData]
  );

  const updateItem = useCallback(
    (updatedItem: T) => {
      setSyncedData((prev) =>
        prev.map((item) => (item.id === updatedItem.id ? updatedItem : item))
      );
      setPendingQueue((prev) =>
        upsertQueueItems(prev, [updatedItem], Date.now())
      );
    },
    [setSyncedData]
  );

  const updateBatchItems = useCallback(
    (updatedItems: T[]) => {
      if (updatedItems.length === 0) return;
      const updatesMap = new Map(updatedItems.map((item) => [item.id, item]));
      const now = Date.now();

      setSyncedData((prev) =>
        prev.map((item) => updatesMap.get(item.id) ?? item)
      );
      setPendingQueue((prev) => upsertQueueItems(prev, updatedItems, now));
    },
    [setSyncedData]
  );

  return {
    data,
    updateItem,
    updateBatchItems,
    setData: setSyncedData,
    addItem,
    addBatchItems,
    removeItems,
    syncStatus,
    triggerManualSync: executeSync,
    hasPendingChanges: pendingQueue.length > 0,
  };
};