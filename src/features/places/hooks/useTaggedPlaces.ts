import { useState, useCallback } from 'react';
import type { Trip } from '../../../shared/types';
import type { TaggedPlace } from '../types/place';
import { applyPlaceRulesToTrip } from '../services/placeRuleService';

const DEFAULT_TAGGED_PLACES: TaggedPlace[] = [
  {
    id: 'default-fisciano-uni',
    label: 'Università',
    addressPattern: 'fisciano',
    category: 'Università',
  },
];

interface UseTaggedPlacesProps {
  trips: Trip[];
  onUpdateTripsBatch: (updatedTrips: Trip[]) => void;
}

export function useTaggedPlaces({
  trips,
  onUpdateTripsBatch,
}: UseTaggedPlacesProps) {
  const [places, setPlaces] = useState<TaggedPlace[]>(DEFAULT_TAGGED_PLACES);

  const savePlaceAndApply = useCallback(
    (newPlaceInput: Omit<TaggedPlace, 'id'>) => {
      const normalizedPattern = newPlaceInput.addressPattern.trim().toLowerCase();
      if (!normalizedPattern) return;

      const createdOrUpdatedPlace: TaggedPlace = {
        ...newPlaceInput,
        id: `place-${normalizedPattern.replace(/\s+/g, '-')}`,
        label: newPlaceInput.label.trim() || newPlaceInput.addressPattern.trim(),
        addressPattern: newPlaceInput.addressPattern.trim(),
        category: newPlaceInput.category.trim(),
      };

      const nextPlaces = (() => {
        const idx = places.findIndex(
          (p) =>
            p.id === createdOrUpdatedPlace.id ||
            p.addressPattern.trim().toLowerCase() === normalizedPattern
        );
        if (idx > -1) {
          const updated = [...places];
          updated[idx] = createdOrUpdatedPlace;
          return updated;
        }
        return [...places, createdOrUpdatedPlace];
      })();

      setPlaces(nextPlaces);

      const modifiedTrips = trips
        .map((trip) => {
          const updatedTrip = applyPlaceRulesToTrip(trip, nextPlaces);
          const changed =
            updatedTrip.category !== trip.category ||
            updatedTrip.is_reimbursed !== trip.is_reimbursed ||
            updatedTrip.reimbursed_at !== trip.reimbursed_at ||
            updatedTrip.is_reimbursable !== trip.is_reimbursable;
          return changed ? updatedTrip : null;
        })
        .filter((t): t is Trip => t !== null);

      if (modifiedTrips.length > 0) {
        onUpdateTripsBatch(modifiedTrips);
      }
    },
    [places, trips, onUpdateTripsBatch]
  );

  return {
    places,
    savePlaceAndApply,
  };
}