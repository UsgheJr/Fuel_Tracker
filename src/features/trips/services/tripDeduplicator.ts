import type { Trip } from '../../../shared/types';

function normalizeText(value?: string): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeTimestamp(isoDate: string): string {
  const parsedMs = new Date(isoDate).getTime();
  return Number.isNaN(parsedMs) ? isoDate.trim() : String(parsedMs);
}

/**
 * Genera un'impronta naturale per individuare viaggi duplicati anche con ID diversi.
 */
export function getTripFingerprint(
  trip: Pick<
    Trip,
    'departure_time' | 'distance_km' | 'departure_address' | 'arrival_address' | 'category'
  >
): string {
  const timeKey = normalizeTimestamp(trip.departure_time);
  const distanceKey = Number(trip.distance_km || 0).toFixed(2);
  const fromKey = normalizeText(trip.departure_address);
  const toKey = normalizeText(trip.arrival_address);
  const categoryKey = normalizeText(String(trip.category ?? ''));

  return `${timeKey}|${distanceKey}|${fromKey}|${toKey}|${categoryKey}`;
}

function countPopulatedFields(trip: Trip): number {
  let score = 0;
  if (trip.arrival_address) score += 1;
  if (trip.departure_address) score += 1;
  if (trip.notes) score += 1;
  if (typeof trip.fuel_efficiency_kpl === 'number' && trip.fuel_efficiency_kpl > 0) score += 1;
  if (trip.refuel_box_id) score += 1;
  if (typeof trip.cost === 'number' && trip.cost > 0) score += 1;
  return score;
}

/**
 * Sceglie il record più affidabile tra due duplicati:
 * 1) Chi è già rimborsato vince sempre (per non perdere rimborsi già saldati).
 * 2) A parità di stato rimborso, vince il record con più informazioni compilate.
 */
export function pickPreferredTrip(existing: Trip, candidate: Trip): Trip {
  const existingReimbursed = Boolean(existing.is_reimbursed);
  const candidateReimbursed = Boolean(candidate.is_reimbursed);

  if (existingReimbursed !== candidateReimbursed) {
    const winner = candidateReimbursed ? candidate : existing;
    const loser = candidateReimbursed ? existing : candidate;
    return {
      ...loser,
      ...winner,
      id: existing.id || candidate.id,
      reimbursed_at: winner.reimbursed_at ?? loser.reimbursed_at,
    };
  }

  const existingScore = countPopulatedFields(existing);
  const candidateScore = countPopulatedFields(candidate);
  const primary = candidateScore > existingScore ? candidate : existing;
  const secondary = candidateScore > existingScore ? existing : candidate;

  return {
    ...secondary,
    ...primary,
    id: existing.id || candidate.id,
    is_reimbursed: existingReimbursed || candidateReimbursed,
    reimbursed_at: existing.reimbursed_at ?? candidate.reimbursed_at,
  };
}

export function deduplicateTrips(trips: Trip[]): Trip[] {
  const byFingerprint = new Map<string, Trip>();

  for (const trip of trips) {
    const fp = getTripFingerprint(trip);
    const current = byFingerprint.get(fp);
    byFingerprint.set(fp, current ? pickPreferredTrip(current, trip) : trip);
  }

  return Array.from(byFingerprint.values());
}

export function mergeTripsWithPriority(primaryTrips: Trip[], secondaryTrips: Trip[]): Trip[] {
  return deduplicateTrips([...primaryTrips, ...secondaryTrips]);
}