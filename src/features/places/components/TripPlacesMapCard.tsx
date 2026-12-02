import React, { useState, useMemo, useCallback } from 'react';
import type { Trip } from '../../../shared/types';
import type { TaggedPlace } from '../types/place';
import { rankFrequentPlaces } from '../services/placeRuleService';
import { LeafletPlacesMap } from './LeafletPlacesMap';
import type { GeoCoordinates } from '../services/geocodingService';

export interface TripPlacesMapCardProps {
  trips: Trip[];
  places: TaggedPlace[];
  categories: string[];
  onSavePlaceAndApply: (place: Omit<TaggedPlace, 'id'>) => void;
}

export const TripPlacesMapCard: React.FC<TripPlacesMapCardProps> = ({
  trips,
  places,
  categories,
  onSavePlaceAndApply,
}) => {
  const [label, setLabel] = useState('');
  const [addressPattern, setAddressPattern] = useState('');
  const [category, setCategory] = useState(categories[0] ?? 'Università');
  const [selectedCoords, setSelectedCoords] = useState<GeoCoordinates | null>(null);

  const frequentPlaces = useMemo(() => rankFrequentPlaces(trips, 5), [trips]);
  const frequentAddresses = useMemo(
    () => frequentPlaces.map((p) => p.label),
    [frequentPlaces]
  );

  const handleMapPointSelected = useCallback(
    (coords: GeoCoordinates, suggestedAddress: string) => {
      setSelectedCoords(coords);
      setAddressPattern(suggestedAddress);
      if (!label.trim()) {
        setLabel(suggestedAddress.split(',')[0].trim());
      }
    },
    [label]
  );

  const handleSelectFrequent = (addr: string) => {
    setAddressPattern(addr);
    setSelectedCoords(null);
    if (!label.trim()) {
      setLabel(addr.split(',')[0].trim());
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressPattern.trim() || !category.trim()) return;

    onSavePlaceAndApply({
      label: label.trim() || addressPattern.trim(),
      addressPattern: addressPattern.trim(),
      category: category.trim(),
      lat: selectedCoords?.lat,
      lng: selectedCoords?.lng,
    });

    setLabel('');
    setAddressPattern('');
    setSelectedCoords(null);
  };

  return (
    <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-800">
            Cartina &amp; Etichettatura Posti
          </h2>
          <p className="text-xs text-slate-400">
            Clicca sulla cartina o scegli un luogo frequentato per assegnare automaticamente una categoria ai viaggi.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> Etichettati ({places.length})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Frequentati
          </span>
        </div>
      </div>

      <LeafletPlacesMap
        places={places}
        frequentAddresses={frequentAddresses}
        selectedCoords={selectedCoords}
        onMapPointSelected={handleMapPointSelected}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Posti più frequentati
          </h3>
          {frequentPlaces.length === 0 ? (
            <p className="text-xs text-slate-400">Nessun viaggio disponibile nel periodo.</p>
          ) : (
            <ul className="space-y-1.5">
              {frequentPlaces.map((item) => (
                <li
                  key={item.placeKey}
                  className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-lg"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectFrequent(item.label)}
                    className="font-semibold text-slate-700 hover:underline text-left truncate"
                    title="Usa questo posto per creare una regola"
                  >
                    {item.label}
                  </button>
                  <span className="text-slate-500 shrink-0 ml-2">
                    {item.visitsCount} {item.visitsCount === 1 ? 'viaggio' : 'viaggi'} ·{' '}
                    {item.totalKm.toFixed(0)} km
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Etichetta o aggiorna posto
          </h3>
          <input
            type="text"
            value={addressPattern}
            onChange={(e) => setAddressPattern(e.target.value)}
            placeholder="Indirizzo o città (es. Fisciano)"
            className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2"
          />
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Nome posto (es. Università)"
            className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          {selectedCoords && (
            <p className="text-[11px] text-emerald-700">
              Coordinate selezionate: {selectedCoords.lat.toFixed(5)}, {selectedCoords.lng.toFixed(5)}
            </p>
          )}
          <button
            type="submit"
            className="w-full text-xs font-semibold bg-slate-800 text-white rounded-lg py-2 px-3 hover:bg-slate-700"
          >
            Salva Posto &amp; Applica ai Viaggi
          </button>
        </form>
      </div>
    </section>
  );
};