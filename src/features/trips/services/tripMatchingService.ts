import type { Trip, RefuelBox } from '../../../shared/types';
import { calculateFuelNeeded } from '../../../shared/utils/fuelConverter';

export interface EnrichedTrip extends Trip {
  calculated_cost: number;
  matchedRefuelBox?: RefuelBox;
  isBoxDateMismatched?: boolean;
  warningMessage?: string;
}

const FALLBACK_PRICE_PER_LITER = 1.859;

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function findLatestBoxBeforeOrAtTrip(
  sortedBoxesAsc: RefuelBox[],
  tripTime: number
): RefuelBox | undefined {
  for (let i = sortedBoxesAsc.length - 1; i >= 0; i -= 1) {
    const candidate = sortedBoxesAsc[i];
    const boxTime = new Date(candidate.refuel_date).getTime();
    if (!Number.isNaN(boxTime) && boxTime <= tripTime) {
      return candidate;
    }
  }
  return undefined;
}

function resolvePriceForTrip(
  trip: Trip,
  tripTime: number,
  sortedBoxesAsc: RefuelBox[],
  refuelBoxes: RefuelBox[]
): { pricePerLiter: number; matchedBox?: RefuelBox } {
  if (trip.refuel_box_id) {
    const explicitBox = refuelBoxes.find((b) => b.id === trip.refuel_box_id);
    if (explicitBox) {
      return {
        pricePerLiter: explicitBox.price_per_liter ?? FALLBACK_PRICE_PER_LITER,
        matchedBox: explicitBox,
      };
    }
  }

  if (sortedBoxesAsc.length > 0 && !Number.isNaN(tripTime)) {
    const latestValidBox = findLatestBoxBeforeOrAtTrip(sortedBoxesAsc, tripTime);
    if (latestValidBox) {
      return {
        pricePerLiter: latestValidBox.price_per_liter ?? FALLBACK_PRICE_PER_LITER,
        matchedBox: latestValidBox,
      };
    }
  }

  return {
    pricePerLiter: FALLBACK_PRICE_PER_LITER,
    matchedBox: undefined,
  };
}

function buildBoxDateWarning(
  tripTime: number,
  matchedBox?: RefuelBox
): { isMismatch: boolean; warningMessage: string } {
  if (!matchedBox || Number.isNaN(tripTime)) {
    return { isMismatch: false, warningMessage: '' };
  }

  const boxTime = new Date(matchedBox.refuel_date).getTime();
  if (Number.isNaN(boxTime) || tripTime >= boxTime) {
    return { isMismatch: false, warningMessage: '' };
  }

  const formattedDate = new Date(matchedBox.refuel_date).toLocaleDateString('it-IT');
  return {
    isMismatch: true,
    warningMessage: `Incongruenza: Il box "${matchedBox.notes || 'Rifornimento'}" è del ${formattedDate}, successivo alla data del viaggio.`,
  };
}

function enrichTripWithCost(
  trip: Trip,
  sortedBoxesAsc: RefuelBox[],
  refuelBoxes: RefuelBox[]
): EnrichedTrip {
  const tripTime = new Date(trip.departure_time).getTime();
  const { pricePerLiter, matchedBox } = resolvePriceForTrip(
    trip,
    tripTime,
    sortedBoxesAsc,
    refuelBoxes
  );

  const litersNeeded = calculateFuelNeeded(
    trip.distance_km,
    trip.fuel_efficiency_kpl,
    trip.consumption_unit
  );

  const roundedCost = roundCurrency(litersNeeded * pricePerLiter);
  const { isMismatch, warningMessage } = buildBoxDateWarning(tripTime, matchedBox);

  return {
    ...trip,
    cost: roundedCost,
    calculated_cost: roundedCost,
    matchedRefuelBox: matchedBox,
    isBoxDateMismatched: isMismatch,
    warningMessage,
  };
}

export function enrichTripsWithCosts(
  trips: Trip[],
  refuelBoxes: RefuelBox[]
): EnrichedTrip[] {
  const sortedBoxesAsc = [...refuelBoxes].sort(
    (a, b) => new Date(a.refuel_date).getTime() - new Date(b.refuel_date).getTime()
  );

  return trips.map((trip) => enrichTripWithCost(trip, sortedBoxesAsc, refuelBoxes));
}