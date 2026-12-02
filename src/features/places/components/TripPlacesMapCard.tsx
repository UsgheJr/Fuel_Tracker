import React, { useState, useMemo } from 'react';
import type { Trip } from '../../../shared/types';
import type { TaggedPlace } from '../types/place';
import { rankFrequentPlaces } from '../services/placeRuleService';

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

  const frequentPlaces = useMemo(() => rankFrequentPlaces(trips, 5), [trips]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressPattern.trim() || !category.trim()) return;

    onSavePlaceAndApply({
      label: label.trim() || addressPattern.trim(),
      addressPattern: addressPattern.trim(),
      category: category.trim(),
    });

    setLabel('');
    setAddressPattern('');
  };

  return (
    <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-800">
            Cartina &amp; Etichettatura Posti
          </h2>
          <p className="text-xs text-slate-400">
            Visualizza i posti più frequentati e associa regole di categoria tramite un unico servizio.
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {places.length} {places.length === 1 ? 'posto salvato' : 'posti salvati'}
        </span>
      </div>

      {/* Area cartina: qui puoi montare Leaflet / MapLibre o visualizzazione geografica dedicata */}
      <div className="h-56 w-full rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-4 text-center">
        <p className="text-xs font-semibold text-slate-700">
          Vista Cartina Viaggi &amp; Luoghi Etichettati
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Collega qui la libreria cartografica (es. Leaflet + OpenStreetMap) passando{' '}
          <code className="text-slate-700">trips</code> e <code className="text-slate-700">places</code>.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    onClick={() => setAddressPattern(item.label)}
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