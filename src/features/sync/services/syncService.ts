import { supabase } from '../../../database/supabaseClient';
import { sanitizeTripForDatabase } from '../../../database/repositories/tripRepository';
import { mapRefuelBoxToDbInsert } from '../../../database/repositories/refuelRepository';
import type { Database } from '../../../database/types/database.type';
import type { PendingItem } from '../../../shared/types/sync';
import type { Trip, RefuelBox } from '../../../shared/types';

export type ValidTableName = keyof Database['public']['Tables'];
type TableInsertRow<T extends ValidTableName> =
  Database['public']['Tables'][T]['Insert'];

function formatPayloadForTable<T extends ValidTableName>(
  tableName: T,
  item: unknown
): TableInsertRow<T> {
  if (tableName === 'trips') {
    return sanitizeTripForDatabase(item as Trip) as TableInsertRow<T>;
  }
  if (tableName === 'refuel_boxes') {
    return mapRefuelBoxToDbInsert(item as RefuelBox) as TableInsertRow<T>;
  }
  return item as TableInsertRow<T>;
}

function extractDeleteIds<T extends { id: string }>(
  pendingItems: PendingItem<T>[]
): string[] {
  const uniqueIds = new Set<string>();
  for (const item of pendingItems) {
    if (item.action === 'DELETE' && item.id) {
      uniqueIds.add(item.id);
    }
  }
  return Array.from(uniqueIds);
}

function extractUpsertPayloads<T extends { id: string }, Table extends ValidTableName>(
  tableName: Table,
  pendingItems: PendingItem<T>[]
): TableInsertRow<Table>[] {
  return pendingItems
    .filter((item) => item.action === 'INSERT' || item.action === 'UPDATE')
    .map((item) => formatPayloadForTable(tableName, item.payload));
}

export class SyncService {
  static async syncPendingItems<T extends { id: string }>(
    tableName: ValidTableName,
    pendingItems: PendingItem<T>[]
  ): Promise<{ success: boolean; error: Error | null }> {
    if (pendingItems.length === 0) {
      return { success: true, error: null };
    }

    try {
      const deleteIds = extractDeleteIds(pendingItems);
      const upsertPayloads = extractUpsertPayloads(tableName, pendingItems);

      if (deleteIds.length > 0) {
        const { error: deleteError } = await supabase
          .from(tableName)
          .delete()
          .in('id', deleteIds);

        if (deleteError) throw deleteError;
      }

      if (upsertPayloads.length > 0) {
        const { error: upsertError } = await supabase
          .from(tableName)
          .upsert(upsertPayloads as never, { onConflict: 'id' });

        if (upsertError) throw upsertError;
      }

      return { success: true, error: null };
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Unknown sync error');
      console.error(
        `[SyncService] Errore sincronizzazione tabella ${tableName}:`,
        error
      );
      return { success: false, error };
    }
  }
}