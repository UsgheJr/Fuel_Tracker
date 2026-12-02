export interface TaggedPlace {
  id: string;
  label: string;
  addressPattern: string;
  category: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  autoMarkReimbursable?: boolean;
}

export interface PlaceFrequencyStat {
  placeKey: string;
  label: string;
  visitsCount: number;
  totalKm: number;
}