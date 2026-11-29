import type { Trip, RefuelBox } from '../../../shared/types';
import { calculateFuelNeeded } from '../../../shared/utils/fuelConverter';

export interface EnrichedTrip extends Trip {
  calculated_cost: number;
  matchedRefuelBox?: RefuelBox;
  isBoxDateMismatched?: boolean;
  warningMessage?: string;
}

const FALLBACK_PRICE_PER_LITER = 1.859;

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
    const latestValidBox = [...sortedBoxesAsc]
      .reverse()
      .find((box) => new Date(box.refuel_date).getTime() <= tripTime);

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

  return {
    isMismatch: true,
    warningMessage: `Incongruenza: Il box "${matchedBox.notes || 'Rifornimento'}" è del ${new Date(
      matchedBox.refuel_date
    ).toLocaleDateString('it-IT')}, successivo alla data del viaggio.`,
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

  const roundedCost = Math.round(litersNeeded * pricePerLiter * 100) / 100;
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