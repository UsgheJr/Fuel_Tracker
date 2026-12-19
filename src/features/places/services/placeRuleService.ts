import type { Trip } from '../../../shared/types';
import type { PlaceFrequencyStat, TaggedPlace } from '../types/place';

const WORK_CATEGORY_NORMALIZED = 'lavoro';

function normalizeText(value?: string | null): string {
  return (value ?? '').trim().toLowerCase();
}

export function isWorkCategory(category?: string | null): boolean {
  return normalizeText(category) === WORK_CATEGORY_NORMALIZED;
}

export function findMatchingPlace(
  trip: Pick<Trip, 'departure_address' | 'arrival_address'>,
  places: TaggedPlace[]
): TaggedPlace | undefined {
  const departure = normalizeText(trip.departure_address);
  const arrival = normalizeText(trip.arrival_address);

  if (!departure && !arrival) return undefined;

  return places.find((place) => {
    const pattern = normalizeText(place.addressPattern) || normalizeText(place.label);
    if (!pattern) return false;
    return departure.includes(pattern) || arrival.includes(pattern);
  });
}

export function applyPlaceRulesToTrip(trip: Trip, places: TaggedPlace[]): Trip {
  const matchedPlace = findMatchingPlace(trip, places);
  const wasWork = isWorkCategory(trip.category);
  const nextCategory = matchedPlace ? matchedPlace.category : trip.category;

  const isReimbursable =
    Boolean(trip.is_reimbursable) ||
    wasWork ||
    isWorkCategory(nextCategory) ||
    Boolean(matchedPlace?.autoMarkReimbursable);

  return {
    ...trip,
    category: nextCategory,
    is_reimbursable: isReimbursable,
    is_reimbursed: Boolean(trip.is_reimbursed),
    reimbursed_at: trip.is_reimbursed ? trip.reimbursed_at : undefined,
  };
}

export function applyPlaceRulesToTrips(trips: Trip[], places: TaggedPlace[]): Trip[] {
  return trips.map((trip) => applyPlaceRulesToTrip(trip, places));
}

export function rankFrequentPlaces(trips: Trip[], limit = 5): PlaceFrequencyStat[] {
  const statsMap = new Map<string, PlaceFrequencyStat>();

  for (const trip of trips) {
    const rawPlace = (trip.arrival_address || trip.departure_address || '').trim();
    if (!rawPlace) continue;

    const key = rawPlace.toLowerCase();
    const existing = statsMap.get(key);

    if (existing) {
      existing.visitsCount += 1;
      existing.totalKm += trip.distance_km || 0;
    } else {
      statsMap.set(key, {
        placeKey: key,
        label: rawPlace,
        visitsCount: 1,
        totalKm: trip.distance_km || 0,
      });
    }
  }

  return Array.from(statsMap.values())
    .sort((a, b) => b.visitsCount - a.visitsCount || b.totalKm - a.totalKm)
    .slice(0, limit);
}