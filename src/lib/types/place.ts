export type PlaceCategory = {
  id: string;
  name: string;
  color: string;
  icon: string;
};

export type Place = {
  id: string;
  name: string | null;
  type: string | null;
  market_name: string | null;
  google_maps_url: string | null;
  photo_url: string | null;
  notes: string | null;
  latitude: number;
  longitude: number;
  status: string;
  category_id: string | null;
  categories: PlaceCategory | null;
  /** URL firmada (temporal) generada en el cliente para mostrar la foto privada. */
  photoSignedUrl?: string | null;
};

export type PlaceDraft = {
  name: string;
  category_id: string;
  type: string;
  market_name: string;
  google_maps_url: string;
  notes: string;
  latitude: string;
  longitude: string;
  photoFile: File | null;
  /** Vista previa: URL firmada existente o blob URL de la foto nueva. */
  previewUrl: string | null;
  existingPhotoPath: string | null;
  removeExistingPhoto: boolean;
};
