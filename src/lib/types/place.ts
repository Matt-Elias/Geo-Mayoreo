export type PlaceCategory = {
  id: string;
  name: string;
  color: string;
};

export type Place = {
  id: string;
  name: string | null;
  type: string | null;
  market_name: string | null;
  google_maps_url: string | null;
  notes: string | null;
  latitude: number;
  longitude: number;
  status: string;
  categories: PlaceCategory | null;
};
