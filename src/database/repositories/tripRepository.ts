import { supabase } from '../supabaseClient';
import { deduplicateTrips } from '../../features/trips/services/tripDeduplicator';
import type { Trip } from '../../shared/types';
import type { EnrichedTrip } from '../../features/trips/services/tripMatchingService';
import type { TablesInsert } from '../types/database.type';

const DEFAULT_CONSUMPTION_UNIT = 'l/100km';
const TRIPS_TABLE = 'trips';

function normalizeNullableString(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Mappatore puro (SRP): Rimuove tutte le proprietà di runtime e calcolate (es. cost, calculated_cost)
 * per garantire perfetta compatibilità con il tipo TablesInsert<'trips'> di Supabase.
 */
export function sanitizeTripForDatabase(
  trip: Trip | EnrichedTrip
): TablesInsert<'trips'> {
  const isReimbursed = Boolean(trip.is_reimbursed);

  return {
    id: trip.id,
    user_id: trip.user_id,
    departure_time: trip.departure_time,
    arrival_time: trip.arrival_time ?? null,
    departure_address: normalizeNullableString(trip.departure_address),
    arrival_address: normalizeNullableString(trip.arrival_address),
    distance_km: trip.distance_km,
    fuel_efficiency_kpl: trip.fuel_efficiency_kpl ?? null,
    consumption_unit: trip.consumption_unit ?? DEFAULT_CONSUMPTION_UNIT,
    refuel_box_id: normalizeNullableString(trip.refuel_box_id),
    category: trip.category,
    notes: normalizeNullableString(trip.notes),
    is_reimbursable: Boolean(trip.is_reimbursable),
    is_reimbursed: isReimbursed,
    reimbursed_at: isReimbursed
      ? trip.reimbursed_at ?? new Date().toISOString()
      : null,
    created_at: trip.created_at ?? undefined,
  };
}

export async function fetchTrips(userId: string): Promise<Trip[]> {
  if (!userId) return [];

  try {
    const { data, error } = await supabase
      .from(TRIPS_TABLE)
      .select('*')
      .eq('user_id', userId)
      .order('departure_time', { ascending: false });

    if (error) {
      console.error('[TripRepository] Errore nel recupero dei viaggi:', error.message);
      throw new Error(`Impossibile caricare i viaggi: ${error.message}`);
    }

    return deduplicateTrips((data as Trip[]) || []);
  } catch (err) {
    console.error('[TripRepository] Eccezione fetchTrips:', err);
    throw err;
  }
}

export async function upsertTrips(trips: (Trip | EnrichedTrip)[]): Promise<void> {
  if (!trips || trips.length === 0) return;

  try {
    const uniqueTrips = deduplicateTrips(trips);
    const sanitizedPayload: TablesInsert<'trips'>[] = uniqueTrips.map(
      sanitizeTripForDatabase
    );

    const { error } = await supabase
      .from(TRIPS_TABLE)
      .upsert(sanitizedPayload, { onConflict: 'id' });

    if (error) {
      console.error(
        "[TripRepository] Errore nell'upsert dei viaggi:",
        error.message
      );
      throw new Error(
        `Impossibile salvare i viaggi nel database: ${error.message}`
      );
    }
  } catch (err) {
    console.error('[TripRepository] Eccezione upsertTrips:', err);
    throw err;
  }
}