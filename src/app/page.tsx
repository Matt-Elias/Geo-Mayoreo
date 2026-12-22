"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useRouter } from "next/navigation";
import LocationChoiceModal from "@/components/location-choice-modal";
import PlaceFormModal from "@/components/place-form-modal";
import PlacesMap from "@/components/places-map-dynamic";
import { CategoryIcon } from "@/lib/category-icons";
import {
  ALLOWED_PLACE_PHOTO_TYPES,
  PLACE_PHOTO_MAX_BYTES,
  PLACE_PHOTO_URL_TTL_SECONDS,
  PLACE_PHOTOS_BUCKET,
} from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Category } from "@/lib/types/category";
import type { Place, PlaceDraft } from "@/lib/types/place";

const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function getPhotoExtension(file: File): string {
  const byMime = MIME_EXTENSIONS[file.type];
  if (byMime) return byMime;
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]+$/.test(fromName)) return fromName;
  return "jpg";
}

type StorageUploadError = {
  message?: string;
  code?: string;
  statusCode?: string | number;
  error?: string;
};

function describePhotoUploadError(error: StorageUploadError): string {
  const message = error.message ?? "";
  const code = String(error.code ?? error.statusCode ?? "");

  if (code === "NoSuchBucket" || /bucket not found/i.test(message)) {
    return "No se encontró el bucket place-photos. Ejecuta supabase/migrations/0002_storage.sql en el SQL Editor de Supabase y vuelve a intentar.";
  }
  if (code === "42501" || /row-level security/i.test(message)) {
    return "Supabase rechazó la subida por permisos (RLS). Revisa las políticas de storage.objects de 0002_storage.sql.";
  }
  if (/exceeded the maximum allowed size|payload too large/i.test(message)) {
    return "La foto supera el límite de tamaño del bucket (10 MB).";
  }
  if (/mime type/i.test(message)) {
    return "El formato de la foto no está permitido por el bucket.";
  }
  return `No se pudo subir la foto: ${message || "error desconocido"}.`;
}

function createEmptyDraft(): PlaceDraft {
  return {
    name: "",
    category_id: "",
    type: "",
    market_name: "",
    google_maps_url: "",
    notes: "",
    latitude: "",
    longitude: "",
    photoFile: null,
    previewUrl: null,
    existingPhotoPath: null,
    removeExistingPhoto: false,
  };
}

function createDraftFromPlace(place: Place): PlaceDraft {
  return {
    name: place.name ?? "",
    category_id: place.category_id ?? place.categories?.id ?? "",
    type: place.type ?? "",
    market_name: place.market_name ?? "",
    google_maps_url: place.google_maps_url ?? "",
    notes: place.notes ?? "",
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    photoFile: null,
    previewUrl: place.photoSignedUrl ?? null,
    existingPhotoPath: place.photo_url,
    removeExistingPhoto: false,
  };
}

export default function Home() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [hiddenCategoryIds, setHiddenCategoryIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [loadingPlaces, setLoadingPlaces] = useState(configured);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingPlace, setEditingPlace] = useState<Place | null>(null);
  const [draft, setDraft] = useState<PlaceDraft | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [locatingHere, setLocatingHere] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [locationChoice, setLocationChoice] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationChoiceError, setLocationChoiceError] = useState<string | null>(
    null,
  );
  const [savingPending, setSavingPending] = useState(false);
  const objectUrlRef = useRef<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoTargetRef = useRef<Place | null>(null);
  const photoBusyRef = useRef(false);

  const clearObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const loadPlaces = useCallback(async () => {
    const supabase = createClient();
    setLoadingPlaces(true);
    setPlacesError(null);
    try {
      const { data, error } = await supabase
        .from("places")
        .select(
          "id, name, type, market_name, google_maps_url, photo_url, notes, latitude, longitude, status, category_id, categories(id, name, color, icon)",
        )
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error al cargar lugares:", error.message);
        setPlacesError("No se pudieron cargar tus lugares. Intenta de nuevo.");
        return;
      }

      const rows = (data ?? []) as unknown as Place[];
      const photoPaths = Array.from(
        new Set(
          rows
            .map((row) => row.photo_url)
            .filter((path): path is string => Boolean(path)),
        ),
      );
      const signedByPath = new Map<string, string>();

      if (photoPaths.length > 0) {
        const { data: signed, error: signedError } = await supabase.storage
          .from(PLACE_PHOTOS_BUCKET)
          .createSignedUrls(photoPaths, PLACE_PHOTO_URL_TTL_SECONDS);
        if (signedError) {
          console.error(
            "Error al firmar URLs de fotos:",
            signedError.message,
          );
        } else {
          for (const item of signed ?? []) {
            if (item.path && item.signedUrl) {
              signedByPath.set(item.path, item.signedUrl);
            }
          }
        }
      }

      setPlaces(
        rows.map((row) => ({
          ...row,
          photoSignedUrl: row.photo_url
            ? (signedByPath.get(row.photo_url) ?? null)
            : null,
        })),
      );
    } catch (error) {
      console.error("Error inesperado al cargar lugares:", error);
      setPlacesError("No se pudieron cargar tus lugares. Intenta de nuevo.");
    } finally {
      setLoadingPlaces(false);
    }
  }, []);

  const loadCategories = useCallback(async () => {
    setCategoriesError(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, color, icon")
        .order("name");
      if (error) {
        console.error("Error al cargar categorías:", error.message);
        setCategoriesError("No se pudieron cargar las categorías.");
        return;
      }
      setCategories((data ?? []) as Category[]);
    } catch (error) {
      console.error("Error inesperado al cargar categorías:", error);
      setCategoriesError("No se pudieron cargar las categorías.");
    }
  }, []);

  useEffect(() => {
    if (!configured) return;
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!data.user) {
          router.replace("/login");
          return;
        }
        setEmail(data.user.email ?? null);
        setUserId(data.user.id);
        return Promise.all([loadPlaces(), loadCategories()]);
      })
      .catch((error) => {
        console.error("Error al inicializar la sesión:", error);
        setLoadingPlaces(false);
        setPlacesError("No se pudieron cargar tus lugares. Intenta de nuevo.");
      });
  }, [configured, loadCategories, loadPlaces, router]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const visiblePlaces = useMemo(() => {
    return places.filter((place) => {
      if (!place.category_id) return true;
      return !hiddenCategoryIds.has(place.category_id);
    });
  }, [places, hiddenCategoryIds]);

  const pendingCount = useMemo(
    () => places.filter((place) => place.status === "pendiente").length,
    [places],
  );

  function toggleCategory(categoryId: string) {
    setHiddenCategoryIds((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  }

  const closeForm = useCallback(() => {
    clearObjectUrl();
    setFormOpen(false);
    setEditingPlace(null);
    setDraft(null);
    setIsPicking(false);
    setFormError(null);
  }, [clearObjectUrl]);

  function openCreateForm() {
    clearObjectUrl();
    setEditingPlace(null);
    setDraft(createEmptyDraft());
    setFormError(null);
    setIsPicking(false);
    setFormOpen(true);
  }

  const handleEditPlace = useCallback(
    (place: Place) => {
      clearObjectUrl();
      setEditingPlace(place);
      setDraft(createDraftFromPlace(place));
      setFormError(null);
      setIsPicking(false);
      setFormOpen(true);
    },
    [clearObjectUrl],
  );

  const handleDeletePlace = useCallback(
    async (place: Place) => {
      const label = place.name?.trim() || "este lugar";
      if (
        !window.confirm(
          `¿Eliminar "${label}"? Esta acción no se puede deshacer.`,
        )
      ) {
        return;
      }
      const supabase = createClient();
      const { data, error } = await supabase
        .from("places")
        .delete()
        .eq("id", place.id)
        .select("id");

      if (error || !data || data.length === 0) {
        console.error("Error al eliminar lugar:", error?.message);
        setPlacesError("No se pudo eliminar el lugar. Intenta de nuevo.");
        return;
      }

      if (place.photo_url) {
        const { error: removeError } = await supabase.storage
          .from(PLACE_PHOTOS_BUCKET)
          .remove([place.photo_url]);
        if (removeError) {
          console.error(
            "No se pudo eliminar la foto del lugar:",
            removeError.message,
          );
        }
      }

      await loadPlaces();
    },
    [loadPlaces],
  );

  const requestPhotoChange = useCallback((place: Place) => {
    if (photoBusyRef.current) return;
    photoTargetRef.current = place;
    const input = photoInputRef.current;
    if (!input) return;
    input.value = "";
    input.click();
  }, []);

  async function handleDirectPhotoInputChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    input.value = "";
    const place = photoTargetRef.current;
    photoTargetRef.current = null;
    if (!file || !place || photoBusyRef.current) return;

    if (!ALLOWED_PLACE_PHOTO_TYPES.includes(file.type)) {
      setPlacesError("Formato de foto no válido. Usa JPG, PNG, WebP o GIF.");
      return;
    }
    if (file.size > PLACE_PHOTO_MAX_BYTES) {
      setPlacesError("La foto pesa más de 10 MB. Elige una más pequeña.");
      return;
    }
    if (!userId) return;

    photoBusyRef.current = true;
    setPhotoBusy(true);
    setPlacesError(null);
    const supabase = createClient();
    const newPath = `${userId}/${crypto.randomUUID()}.${getPhotoExtension(file)}`;
    let uploaded = false;
    let savedToDb = false;

    try {
      const { error: uploadError } = await supabase.storage
        .from(PLACE_PHOTOS_BUCKET)
        .upload(newPath, file, {
          contentType: file.type,
          cacheControl: "3600",
          upsert: false,
        });
      if (uploadError) {
        console.error("Error al subir la foto:", uploadError);
        setPlacesError(describePhotoUploadError(uploadError));
        return;
      }
      uploaded = true;

      const { error: updateError } = await supabase
        .from("places")
        .update({ photo_url: newPath })
        .eq("id", place.id);
      if (updateError) {
        console.error("Error al actualizar la foto del lugar:", updateError);
        setPlacesError(
          "No se pudo guardar la foto en el lugar. Intenta de nuevo.",
        );
        return;
      }
      savedToDb = true;

      if (place.photo_url && place.photo_url !== newPath) {
        const { error: removeError } = await supabase.storage
          .from(PLACE_PHOTOS_BUCKET)
          .remove([place.photo_url]);
        if (removeError) {
          console.error(
            "No se pudo eliminar la foto anterior:",
            removeError.message,
          );
        }
      }

      await loadPlaces();
    } catch (error) {
      console.error("Error inesperado al actualizar la foto:", error);
      setPlacesError("Ocurrió un error inesperado al actualizar la foto.");
    } finally {
      if (uploaded && !savedToDb) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(PLACE_PHOTOS_BUCKET)
            .remove([newPath]);
          if (cleanupError) {
            console.error(
              "No se pudo limpiar la foto subida:",
              cleanupError.message,
            );
          }
        } catch (cleanupError) {
          console.error("No se pudo limpiar la foto subida:", cleanupError);
        }
      }
      photoBusyRef.current = false;
      setPhotoBusy(false);
    }
  }

  const handleRemovePhotoDirect = useCallback(
    async (place: Place) => {
      if (photoBusyRef.current) return;
      const label = place.name?.trim() || "este lugar";
      if (!window.confirm(`¿Quitar la foto de "${label}"?`)) return;

      photoBusyRef.current = true;
      setPhotoBusy(true);
      setPlacesError(null);
      const supabase = createClient();
      try {
        const { error } = await supabase
          .from("places")
          .update({ photo_url: null })
          .eq("id", place.id);
        if (error) {
          console.error("Error al quitar la foto del lugar:", error.message);
          setPlacesError("No se pudo quitar la foto. Intenta de nuevo.");
          return;
        }
        if (place.photo_url) {
          const { error: removeError } = await supabase.storage
            .from(PLACE_PHOTOS_BUCKET)
            .remove([place.photo_url]);
          if (removeError) {
            console.error(
              "No se pudo eliminar la foto de Storage:",
              removeError.message,
            );
          }
        }
        await loadPlaces();
      } catch (error) {
        console.error("Error inesperado al quitar la foto:", error);
        setPlacesError("Ocurrió un error inesperado al quitar la foto.");
      } finally {
        photoBusyRef.current = false;
        setPhotoBusy(false);
      }
    },
    [loadPlaces],
  );

  const handleDraftChange = useCallback((patch: Partial<PlaceDraft>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const handlePhotoSelect = useCallback(
    (file: File | null) => {
      if (!file) return;
      if (!ALLOWED_PLACE_PHOTO_TYPES.includes(file.type)) {
        setFormError("Formato de foto no válido. Usa JPG, PNG, WebP o GIF.");
        return;
      }
      if (file.size > PLACE_PHOTO_MAX_BYTES) {
        setFormError("La foto pesa más de 10 MB. Elige una más pequeña.");
        return;
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      const objectUrl = URL.createObjectURL(file);
      objectUrlRef.current = objectUrl;
      setFormError(null);
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              photoFile: file,
              previewUrl: objectUrl,
              removeExistingPhoto: false,
            }
          : prev,
      );
    },
    [],
  );

  const handleRemovePhoto = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            photoFile: null,
            previewUrl: null,
            removeExistingPhoto: Boolean(prev.existingPhotoPath),
          }
        : prev,
    );
  }, []);

  const handlePickOnMap = useCallback(() => {
    setFormError(null);
    setIsPicking(true);
  }, []);

  const handlePickLocation = useCallback(
    (coords: { latitude: number; longitude: number }) => {
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              latitude: coords.latitude.toFixed(6),
              longitude: coords.longitude.toFixed(6),
            }
          : prev,
      );
      setIsPicking(false);
    },
    [],
  );

  function handleSaveHere() {
    if (locatingHere || savingPending) return;
    setGeoError(null);
    if (!("geolocation" in navigator)) {
      setGeoError("Tu navegador no permite usar la geolocalización.");
      return;
    }
    setLocatingHere(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocatingHere(false);
        setLocationChoiceError(null);
        setLocationChoice({
          latitude: Number(position.coords.latitude.toFixed(6)),
          longitude: Number(position.coords.longitude.toFixed(6)),
        });
      },
      (error) => {
        setLocatingHere(false);
        if (error.code === error.PERMISSION_DENIED) {
          setGeoError(
            "Permiso de ubicación denegado. Actívalo en los ajustes del navegador e intenta de nuevo.",
          );
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setGeoError(
            "No se pudo obtener tu ubicación. Verifica que el GPS esté activado.",
          );
        } else if (error.code === error.TIMEOUT) {
          setGeoError(
            "Se agotó el tiempo para obtener tu ubicación. Intenta de nuevo.",
          );
        } else {
          setGeoError("No se pudo obtener tu ubicación. Intenta de nuevo.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  function handleFillNow() {
    if (!locationChoice) return;
    clearObjectUrl();
    const nextDraft = createEmptyDraft();
    nextDraft.latitude = locationChoice.latitude.toFixed(6);
    nextDraft.longitude = locationChoice.longitude.toFixed(6);
    setEditingPlace(null);
    setDraft(nextDraft);
    setFormError(null);
    setIsPicking(false);
    setLocationChoice(null);
    setLocationChoiceError(null);
    setFormOpen(true);
  }

  async function handleFillLater() {
    if (!locationChoice || savingPending || !userId) return;
    setSavingPending(true);
    setLocationChoiceError(null);
    const supabase = createClient();
    try {
      const { error } = await supabase.from("places").insert({
        user_id: userId,
        latitude: locationChoice.latitude,
        longitude: locationChoice.longitude,
        status: "pendiente",
      });
      if (error) {
        console.error("Error al guardar lugar pendiente:", error.message);
        setLocationChoiceError(
          "No se pudo guardar el lugar pendiente. Intenta de nuevo.",
        );
        return;
      }
      setLocationChoice(null);
      await loadPlaces();
    } catch (error) {
      console.error("Error inesperado al guardar lugar pendiente:", error);
      setLocationChoiceError(
        "Ocurrió un error inesperado al guardar. Intenta de nuevo.",
      );
    } finally {
      setSavingPending(false);
    }
  }

  const closeLocationChoice = useCallback(() => {
    setLocationChoice(null);
    setLocationChoiceError(null);
  }, []);

  async function handleSavePlace() {
    if (!draft || saving || !userId) return;

    const editingPending = editingPlace?.status === "pendiente";
    const name = draft.name.trim();
    if (!name && !editingPending) {
      setFormError("Escribe un nombre para el lugar.");
      return;
    }

    const latitude = Number(draft.latitude);
    const longitude = Number(draft.longitude);
    if (
      draft.latitude.trim() === "" ||
      draft.longitude.trim() === "" ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setFormError(
        "Falta la ubicación. Elígela en el mapa o usa tu ubicación actual.",
      );
      return;
    }

    if (draft.photoFile) {
      if (!ALLOWED_PLACE_PHOTO_TYPES.includes(draft.photoFile.type)) {
        setFormError("Formato de foto no válido. Usa JPG, PNG, WebP o GIF.");
        return;
      }
      if (draft.photoFile.size > PLACE_PHOTO_MAX_BYTES) {
        setFormError("La foto pesa más de 10 MB. Elige una más pequeña.");
        return;
      }
    }

    setSaving(true);
    setFormError(null);
    const supabase = createClient();
    let uploadedPath: string | null = null;
    let savedToDb = false;

    try {
      if (draft.photoFile) {
        const path = `${userId}/${crypto.randomUUID()}.${getPhotoExtension(
          draft.photoFile,
        )}`;
        const { error: uploadError } = await supabase.storage
          .from(PLACE_PHOTOS_BUCKET)
          .upload(path, draft.photoFile, {
            contentType: draft.photoFile.type,
            cacheControl: "3600",
            upsert: false,
          });
        if (uploadError) {
          console.error("Error al subir la foto:", uploadError);
          setFormError(describePhotoUploadError(uploadError));
          return;
        }
        uploadedPath = path;
      }

      const keepExistingPhoto = !draft.photoFile && !draft.removeExistingPhoto;
      const photoPath =
        uploadedPath ?? (keepExistingPhoto ? draft.existingPhotoPath : null);

      const payload = {
        name: name || null,
        category_id: draft.category_id || null,
        type: draft.type || null,
        market_name: draft.market_name.trim() || null,
        google_maps_url: draft.google_maps_url.trim() || null,
        notes: draft.notes.trim() || null,
        latitude,
        longitude,
        photo_url: photoPath,
      };

      const nextStatus = editingPlace
        ? editingPending
          ? name
            ? "completo"
            : "pendiente"
          : editingPlace.status
        : "completo";

      const { error: saveError } = editingPlace
        ? await supabase
            .from("places")
            .update({ ...payload, status: nextStatus })
            .eq("id", editingPlace.id)
        : await supabase
            .from("places")
            .insert({ ...payload, user_id: userId, status: nextStatus });

      if (saveError) {
        console.error("Error al guardar lugar:", saveError.message);
        if (uploadedPath) {
          const { error: cleanupError } = await supabase.storage
            .from(PLACE_PHOTOS_BUCKET)
            .remove([uploadedPath]);
          if (cleanupError) {
            console.error(
              "No se pudo limpiar la foto subida:",
              cleanupError.message,
            );
          }
        }
        setFormError(
          editingPlace
            ? "No se pudieron guardar los cambios. Intenta de nuevo."
            : "No se pudo guardar el lugar. Intenta de nuevo.",
        );
        return;
      }

      savedToDb = true;

      const previousPhotoPath = draft.existingPhotoPath;
      if (previousPhotoPath && previousPhotoPath !== photoPath) {
        const { error: removeError } = await supabase.storage
          .from(PLACE_PHOTOS_BUCKET)
          .remove([previousPhotoPath]);
        if (removeError) {
          console.error(
            "No se pudo eliminar la foto anterior:",
            removeError.message,
          );
        }
      }

      await loadPlaces();
      closeForm();
    } catch (error) {
      console.error("Error inesperado al guardar el lugar:", error);
      if (uploadedPath && !savedToDb) {
        try {
          await supabase.storage
            .from(PLACE_PHOTOS_BUCKET)
            .remove([uploadedPath]);
        } catch (cleanupError) {
          console.error("No se pudo limpiar la foto subida:", cleanupError);
        }
      }
      setFormError("Ocurrió un error inesperado al guardar. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  if (!configured) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="max-w-md rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <h1 className="mb-2 text-lg font-semibold">Configura Supabase</h1>
          <p>
            Copia <code>.env.example</code> a <code>.env.local</code> y agrega
            <code> NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
          </p>
        </div>
      </main>
    );
  }

  const draftLatitude =
    draft && draft.latitude.trim() !== "" ? Number(draft.latitude) : NaN;
  const draftLongitude =
    draft && draft.longitude.trim() !== "" ? Number(draft.longitude) : NaN;
  const hasDraftCoords =
    Number.isFinite(draftLatitude) &&
    Number.isFinite(draftLongitude) &&
    draftLatitude >= -90 &&
    draftLatitude <= 90 &&
    draftLongitude >= -180 &&
    draftLongitude <= 180;
  const previewLatitude = hasDraftCoords
    ? draftLatitude
    : (locationChoice?.latitude ?? null);
  const previewLongitude = hasDraftCoords
    ? draftLongitude
    : (locationChoice?.longitude ?? null);

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      <input
        ref={photoInputRef}
        type="file"
        accept={ALLOWED_PLACE_PHOTO_TYPES.join(",")}
        className="hidden"
        onChange={handleDirectPhotoInputChange}
      />
      <header className="z-10 flex items-center justify-between gap-3 border-b border-zinc-200/80 bg-white/90 px-4 py-2.5 backdrop-blur dark:border-zinc-800/80 dark:bg-zinc-950/90">
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-semibold tracking-tight">
            Mayoreo CDMX
          </h1>
          {email && (
            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              {email}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {pendingCount > 0 && (
            <span
              title="Lugares pendientes por completar"
              className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200"
            >
              <span className="sm:hidden">{pendingCount} pend.</span>
              <span className="hidden sm:inline">
                {pendingCount} pendiente{pendingCount === 1 ? "" : "s"} por
                completar
              </span>
            </span>
          )}
          <button
            onClick={handleSignOut}
            disabled={signingOut}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            {signingOut ? "Saliendo..." : "Cerrar sesión"}
          </button>
        </div>
      </header>

      {(categories.length > 0 || categoriesError) && (
        <div className="no-scrollbar z-10 flex items-center gap-2 overflow-x-auto border-b border-zinc-200/80 bg-white/90 px-4 py-2.5 backdrop-blur dark:border-zinc-800/80 dark:bg-zinc-950/90">
          <span className="shrink-0 pr-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            Categorías
          </span>
          {categoriesError ? (
            <span className="text-xs text-red-600 dark:text-red-400">
              {categoriesError}{" "}
              <button
                type="button"
                onClick={loadCategories}
                className="font-medium underline"
              >
                Reintentar
              </button>
            </span>
          ) : (
            categories.map((category) => {
              const visible = !hiddenCategoryIds.has(category.id);
              return (
                <label
                  key={category.id}
                  title={
                    visible ? "Ocultar en el mapa" : "Mostrar en el mapa"
                  }
                  className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-all ${
                    visible
                      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                      : "border-zinc-200 bg-white/95 text-zinc-500 opacity-70 hover:opacity-100 dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-400"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={visible}
                    onChange={() => toggleCategory(category.id)}
                  />
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: category.color }}
                    aria-hidden="true"
                  />
                  <CategoryIcon
                    name={category.icon}
                    className="h-3.5 w-3.5 shrink-0"
                  />
                  <span>{category.name}</span>
                </label>
              );
            })
          )}
        </div>
      )}

      <section className="relative flex-1">
        <PlacesMap
          places={visiblePlaces}
          pickMode={isPicking}
          draftLatitude={previewLatitude}
          draftLongitude={previewLongitude}
          onPickLocation={handlePickLocation}
          onEditPlace={handleEditPlace}
          onDeletePlace={handleDeletePlace}
          onChangePhoto={requestPhotoChange}
          onRemovePhoto={handleRemovePhotoDirect}
        />

        {(loadingPlaces || photoBusy || locatingHere) && (
          <div className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center">
            <p className="rounded-full bg-white px-4 py-1.5 text-sm text-zinc-700 shadow dark:bg-zinc-900 dark:text-zinc-200">
              {locatingHere
                ? "Obteniendo ubicación..."
                : photoBusy
                  ? "Actualizando foto..."
                  : "Cargando lugares..."}
            </p>
          </div>
        )}

        {geoError && (
          <div className="absolute inset-x-4 top-4 z-30 flex justify-center">
            <div className="flex items-center gap-3 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-900 shadow dark:bg-amber-950 dark:text-amber-100">
              <span>{geoError}</span>
              <button
                type="button"
                onClick={() => setGeoError(null)}
                className="font-medium underline"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        {placesError && (
          <div className="absolute inset-x-4 top-4 z-10 flex justify-center">
            <div className="flex items-center gap-3 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700 shadow dark:bg-red-950 dark:text-red-200">
              <span>{placesError}</span>
              <button
                onClick={loadPlaces}
                className="font-medium underline"
              >
                Reintentar
              </button>
            </div>
          </div>
        )}

        {isPicking && (
          <div className="pointer-events-none absolute inset-x-0 top-4 z-30 flex justify-center px-4">
            <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-zinc-900 px-4 py-2 text-sm text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900">
              <span>Toca el mapa para fijar la ubicación</span>
              <button
                type="button"
                onClick={() => setIsPicking(false)}
                className="font-semibold underline"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {!loadingPlaces &&
          !placesError &&
          !isPicking &&
          places.length === 0 && (
            <div className="pointer-events-none absolute inset-x-4 bottom-24 z-10 flex justify-center">
              <p className="max-w-sm rounded-xl bg-white/95 px-4 py-2.5 text-center text-sm text-zinc-700 shadow dark:bg-zinc-900/95 dark:text-zinc-200">
                Aún no tienes lugares guardados. Toca &quot;Nuevo lugar&quot;
                o &quot;Guardar aquí&quot; para agregar el primero.
              </p>
            </div>
          )}

        {!loadingPlaces &&
          !placesError &&
          places.length > 0 &&
          visiblePlaces.length === 0 && (
            <div className="pointer-events-none absolute inset-x-4 bottom-24 z-10 flex justify-center">
              <p className="max-w-sm rounded-xl bg-white/95 px-4 py-2.5 text-center text-sm text-zinc-700 shadow dark:bg-zinc-900/95 dark:text-zinc-200">
                Todos los lugares están ocultos por los filtros de categoría.
              </p>
            </div>
          )}

        {!isPicking && (
          <div className="absolute bottom-6 right-4 z-20 flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={handleSaveHere}
              disabled={locatingHere || savingPending}
              className="flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-zinc-800 active:scale-95 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"
                />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              {locatingHere ? "Obteniendo..." : "Guardar aquí"}
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              disabled={locatingHere}
              className="rounded-full border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 shadow-lg transition hover:bg-zinc-100 active:scale-95 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              + Nuevo lugar
            </button>
          </div>
        )}

        {formOpen && !isPicking && draft && (
          <PlaceFormModal
            mode={editingPlace ? "edit" : "create"}
            isPending={editingPlace?.status === "pendiente"}
            draft={draft}
            categories={categories}
            saving={saving}
            error={formError}
            onChange={handleDraftChange}
            onPhotoSelect={handlePhotoSelect}
            onRemovePhoto={handleRemovePhoto}
            onPickOnMap={handlePickOnMap}
            onClose={closeForm}
            onSubmit={handleSavePlace}
          />
        )}

        {locationChoice && (
          <LocationChoiceModal
            latitude={locationChoice.latitude}
            longitude={locationChoice.longitude}
            saving={savingPending}
            error={locationChoiceError}
            onFillNow={handleFillNow}
            onFillLater={handleFillLater}
            onClose={closeLocationChoice}
          />
        )}
      </section>
    </main>
  );
}
