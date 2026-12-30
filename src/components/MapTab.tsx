import {
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  type MapCameraChangedEvent,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Coffee,
  Compass,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import type { CafeSpot } from '../types/coffee';
import {
  calculateDistanceMeters,
  formatDistanceId,
  getPlacesSessionCache,
  notifyQuotaIfNeeded,
  setPlacesSessionCache,
} from '../utils/googlePlaces';

interface MapTabProps {
  hasApiKey: boolean;
  quotaExceeded: boolean;
  cafes: CafeSpot[];
  onCafesUpdated: (cafes: CafeSpot[]) => void;
  onSelectCafeToLog: (cafeName: string) => void;
}

const QUICK_CITIES: Array<{ label: string; lat: number; lng: number }> = [
  { label: 'Jakarta', lat: -6.2088, lng: 106.8456 },
  { label: 'Bandung', lat: -6.9175, lng: 107.6191 },
  { label: 'Yogyakarta', lat: -7.7956, lng: 110.3695 },
  { label: 'Surabaya', lat: -7.2575, lng: 112.7521 },
];

const DEFAULT_CENTER = { lat: -6.2088, lng: 106.8456, label: 'Jakarta' };

function formatBusinessStatusId(status?: string): string | null {
  if (!status) return null;
  if (status === 'OPERATIONAL') return 'Beroperasi';
  if (status === 'CLOSED_TEMPORARILY') return 'Tutup sementara';
  if (status === 'CLOSED_PERMANENTLY') return 'Tutup permanen';
  return null;
}

export function MapTab({
  hasApiKey,
  quotaExceeded,
  cafes,
  onCafesUpdated,
  onSelectCafeToLog,
}: MapTabProps) {
  const apiStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const mapInstance = useMap();

  const [cameraCenter, setCameraCenter] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_CENTER.lat,
    lng: DEFAULT_CENTER.lng,
  });
  const [cameraZoom, setCameraZoom] = useState<number>(15);
  const [activeCenter, setActiveCenter] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [userPosition, setUserPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedCafeId, setSelectedCafeId] = useState<string | null>(null);
  const [infoWindowCafeId, setInfoWindowCafeId] = useState<string | null>(null);

  const [loadingLocation, setLoadingLocation] = useState(false);
  const [loadingCafes, setLoadingCafes] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [cafeError, setCafeError] = useState<string | null>(null);
  const [mapMovedFromQuery, setMapMovedFromQuery] = useState(false);

  // Pencarian kota via Places API (New) AutocompleteSuggestion + SearchByText
  const [cityQuery, setCityQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const [cityError, setCityError] = useState<string | null>(null);

  // Input nama kafe manual jika peta gagal atau tidak tersedia
  const [manualCafeName, setManualCafeName] = useState('');
  const [manualCafeError, setManualCafeError] = useState<string | null>(null);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastAutocompleteKeyRef = useRef<string | null>(null);
  const lastNearbyKeyRef = useRef<string | null>(null);
  const inFlightNearbyRef = useRef<{ key: string; promise: Promise<CafeSpot[]> } | null>(null);
  const onCafesUpdatedRef = useRef(onCafesUpdated);
  onCafesUpdatedRef.current = onCafesUpdated;

  const isMapSdkError =
    !hasApiKey ||
    quotaExceeded ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  const loadNearbyCafes = useCallback(
    async (lat: number, lng: number, label: string, forceRefresh = false) => {
      if (!placesLib || isMapSdkError) return;

      const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
      setActiveCenter({ lat, lng, label });
      setCameraCenter({ lat, lng });
      setCameraZoom(15);
      setMapMovedFromQuery(false);
      setCafeError(null);

      if (!forceRefresh) {
        const cached = getPlacesSessionCache(cacheKey);
        if (cached) {
          const updated = cached
            .map((c) => ({
              ...c,
              distanceMeters: calculateDistanceMeters(lat, lng, c.lat, c.lng),
            }))
            .sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
          onCafesUpdatedRef.current(updated);
          setSelectedCafeId(updated[0]?.id ?? null);
          return;
        }
      }

      if (!forceRefresh && lastNearbyKeyRef.current === cacheKey && inFlightNearbyRef.current?.key === cacheKey) {
        try {
          const sharedResults = await inFlightNearbyRef.current.promise;
          onCafesUpdatedRef.current(sharedResults);
          setSelectedCafeId(sharedResults[0]?.id ?? null);
        } catch {
          // Ditangani oleh pemanggil utama
        }
        return;
      }

      lastNearbyKeyRef.current = cacheKey;
      setLoadingCafes(true);

      const requestPromise = (async (): Promise<CafeSpot[]> => {
        const { Place, SearchNearbyRankPreference } = placesLib;
        // Hanya minta field lokasi & identitas — tanpa ulasan atau foto pengguna Google
        const request: google.maps.places.SearchNearbyRequest = {
          fields: ['id', 'displayName', 'location', 'formattedAddress', 'businessStatus'],
          locationRestriction: {
            center: { lat, lng },
            radius: 1500,
          },
          includedPrimaryTypes: ['cafe', 'coffee_shop'],
          maxResultCount: 15,
          rankPreference: SearchNearbyRankPreference.DISTANCE,
          language: 'id',
          region: 'ID',
          internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        };

        const { places } = await Place.searchNearby(request);
        const mapped: CafeSpot[] = [];

        for (const place of places) {
          const loc = place.location;
          if (!loc) continue;
          const pLat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const pLng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;

          mapped.push({
            id: place.id || `${pLat},${pLng}`,
            name: place.displayName || 'Kafe',
            lat: pLat,
            lng: pLng,
            address: place.formattedAddress || undefined,
            businessStatus: place.businessStatus ? String(place.businessStatus) : undefined,
            distanceMeters: calculateDistanceMeters(lat, lng, pLat, pLng),
          });
        }

        mapped.sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
        setPlacesSessionCache(cacheKey, mapped);
        return mapped;
      })();

      inFlightNearbyRef.current = { key: cacheKey, promise: requestPromise };

      try {
        const mapped = await requestPromise;
        onCafesUpdatedRef.current(mapped);
        setSelectedCafeId(mapped[0]?.id ?? null);
        setInfoWindowCafeId(null);
      } catch (err) {
        notifyQuotaIfNeeded(err);
        setCafeError(
          'Gagal memuat daftar kafe dari Google Places API (New). Periksa koneksi atau gunakan input nama kafe manual.'
        );
      } finally {
        if (inFlightNearbyRef.current?.key === cacheKey) {
          inFlightNearbyRef.current = null;
        }
        setLoadingCafes(false);
      }
    },
    [placesLib, isMapSdkError]
  );

  const requestUserLocation = useCallback(() => {
    if (isMapSdkError) return;

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationMessage(
        'Peramban ini tidak mendukung GPS. Cari nama kota atau area di atas untuk menemukan kafe terdekat.'
      );
      if (!activeCenter && placesLib) {
        void loadNearbyCafes(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng, DEFAULT_CENTER.label);
      }
      return;
    }

    setLoadingLocation(true);
    setLocationMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLoadingLocation(false);
        setUserPosition({ lat, lng });
        setLocationMessage(null);
        void loadNearbyCafes(lat, lng, 'Lokasi Kamu');
      },
      (err) => {
        setLoadingLocation(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationMessage(
            'Izin lokasi ditolak. Cari nama kota atau pilih kota cepat di bawah untuk mencari kafe via Google Maps.'
          );
        } else {
          setLocationMessage(
            'Lokasi tidak dapat dideteksi saat ini. Gunakan pencarian kota di atas untuk mencari kafe.'
          );
        }
        if (!activeCenter && placesLib) {
          void loadNearbyCafes(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng, DEFAULT_CENTER.label);
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 60000,
      }
    );
  }, [activeCenter, isMapSdkError, loadNearbyCafes, placesLib]);

  // Trigger lokasi awal sekali saat placesLib siap
  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current || !placesLib || isMapSdkError) return;
    didInitRef.current = true;
    requestUserLocation();
  }, [placesLib, isMapSdkError, requestUserLocation]);

  // Debounced AutocompleteSuggestion untuk pencarian kota (>= 250ms, session token)
  useEffect(() => {
    if (!placesLib || isMapSdkError) return;
    const trimmed = cityQuery.trim();
    if (trimmed.length < 2) {
      lastAutocompleteKeyRef.current = null;
      setSuggestions([]);
      return;
    }

    const reqKey = trimmed.toLowerCase();
    if (lastAutocompleteKeyRef.current === reqKey) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      lastAutocompleteKeyRef.current = reqKey;

      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['id'],
          language: 'id',
          region: 'ID',
          internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        });
        if (!cancelled) {
          setSuggestions(res.suggestions.slice(0, 5));
        }
      } catch (err) {
        if (!cancelled) {
          notifyQuotaIfNeeded(err);
          setSuggestions([]);
        }
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cityQuery, placesLib, isMapSdkError]);

  const handleSelectSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    if (!placesLib || !suggestion.placePrediction) return;
    const pred = suggestion.placePrediction;
    const label = pred.mainText?.text || pred.text.text;

    setSearchingCity(true);
    setCityError(null);
    setSuggestions([]);

    try {
      const place = pred.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'location'],
      });
      sessionTokenRef.current = null;
      lastAutocompleteKeyRef.current = null;

      if (!place.location) {
        setCityError('Koordinat area tersebut tidak tersedia. Coba pilih kota lain.');
        return;
      }

      const lat =
        typeof place.location.lat === 'function'
          ? place.location.lat()
          : Number(place.location.lat);
      const lng =
        typeof place.location.lng === 'function'
          ? place.location.lng()
          : Number(place.location.lng);

      setCityQuery(place.displayName || label);
      setLocationMessage(null);
      await loadNearbyCafes(lat, lng, place.displayName || label);
    } catch (err) {
      notifyQuotaIfNeeded(err);
      setCityError('Gagal membuka area pilihanmu. Periksa koneksi lalu coba lagi.');
    } finally {
      setSearchingCity(false);
    }
  };

  const handleCitySearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = cityQuery.trim();
    if (!trimmed) {
      setCityError('Masukkan nama kota atau kawasan yang ingin dicari.');
      return;
    }

    if (!placesLib || isMapSdkError) {
      setCityError('Layanan peta belum siap. Gunakan input nama kafe manual di bawah.');
      return;
    }

    setSearchingCity(true);
    setCityError(null);
    setSuggestions([]);

    try {
      const { Place } = placesLib;
      const { places } = await Place.searchByText({
        textQuery: trimmed,
        fields: ['displayName', 'location'],
        language: 'id',
        region: 'ID',
        maxResultCount: 1,
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      });

      const target = places[0];
      if (!target || !target.location) {
        setCityError(`Area "${trimmed}" tidak ditemukan. Coba nama kota atau kecamatan lain.`);
        return;
      }

      const lat =
        typeof target.location.lat === 'function'
          ? target.location.lat()
          : Number(target.location.lat);
      const lng =
        typeof target.location.lng === 'function'
          ? target.location.lng()
          : Number(target.location.lng);

      const label = target.displayName || trimmed;
      setLocationMessage(null);
      await loadNearbyCafes(lat, lng, label);
    } catch (err) {
      notifyQuotaIfNeeded(err);
      setCityError('Gagal mencari kota via Google Places. Coba lagi atau catat kafe manual.');
    } finally {
      setSearchingCity(false);
    }
  };

  const handleCameraChanged = useCallback((ev: MapCameraChangedEvent) => {
    setCameraCenter(ev.detail.center);
    setCameraZoom(ev.detail.zoom);
    setMapMovedFromQuery(true);
  }, []);

  const handleSearchCurrentMapArea = () => {
    void loadNearbyCafes(cameraCenter.lat, cameraCenter.lng, 'Area Peta', true);
  };

  const handleFocusCafeOnMap = (cafe: CafeSpot) => {
    setSelectedCafeId(cafe.id);
    setInfoWindowCafeId(cafe.id);
    setCameraCenter({ lat: cafe.lat, lng: cafe.lng });
    if (mapInstance) {
      mapInstance.panTo({ lat: cafe.lat, lng: cafe.lng });
    }
  };

  const handleManualCafeSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = manualCafeName.trim();
    if (!trimmed) {
      setManualCafeError('Tulis nama kafe terlebih dahulu sebelum melanjutkan.');
      return;
    }
    setManualCafeError(null);
    onSelectCafeToLog(trimmed);
  };

  const selectedCafe = cafes.find((c) => c.id === selectedCafeId) ?? null;
  const infoWindowCafe = cafes.find((c) => c.id === infoWindowCafeId) ?? null;

  // Tampilan fallback yang jelas jika Google Maps gagal dimuat / key tidak tersedia / kuota habis
  if (isMapSdkError) {
    const errorDetail = !hasApiKey
      ? 'Kunci Google Maps API (GOOGLE_MAPS_API_KEY) belum dikonfigurasi pada environment aplikasi.'
      : quotaExceeded
        ? 'Batas kuota Google Maps Platform saat ini tercapai atau otorisasi ditolak.'
        : 'Gagal memuat Google Maps JavaScript API. Periksa koneksi internet atau konfigurasi API key.';

    return (
      <div className="h-full overflow-y-auto px-4 py-6 lg:px-8 lg:py-10 bg-[#FAF8F5]">
        <div className="max-w-xl mx-auto space-y-5">
          <div className="rounded-2xl border border-[#F0C6BE] bg-white p-5 space-y-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3F2] text-[#B42318] shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-[#1C1613]">
                  Peta Google Maps tidak dapat dimuat
                </h1>
                <p className="text-sm text-[#5C5048] leading-relaxed">{errorDetail}</p>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleManualCafeSubmit}
            className="rounded-2xl border border-[#E8E0D5] bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <Coffee className="h-5 w-5 text-[#C85A17]" />
              <h2 className="font-display text-base font-bold text-[#1C1613]">
                Input Nama Kafe Manual
              </h2>
            </div>
            <p className="text-xs text-[#6E6259] leading-relaxed">
              Kamu tetap bisa mencatat kunjungan ngopi, menyimpan foto, memantau statistik, dan membuat Kartu Ngopi tanpa peta.
            </p>

            <div className="space-y-2">
              <label htmlFor="manual-cafe-fallback" className="block text-xs font-semibold text-[#1C1613]">
                Nama Kafe
              </label>
              <input
                id="manual-cafe-fallback"
                type="text"
                value={manualCafeName}
                onChange={(e) => {
                  setManualCafeName(e.target.value);
                  if (manualCafeError) setManualCafeError(null);
                }}
                placeholder="Contoh: Kopi Tuku Cipete"
                maxLength={80}
                className="w-full min-h-[44px] rounded-xl border border-[#DED5C9] bg-[#FAF8F5] px-3.5 text-sm text-[#1C1613] placeholder:text-[#96897E] focus:border-[#C85A17] focus:bg-white focus:outline-none"
              />
              {manualCafeError && <p className="text-xs text-[#B42318]">{manualCafeError}</p>}
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#1C1613] text-white text-sm font-semibold hover:bg-[#322823] transition-colors"
            >
              Lanjut Catat di Kafe Ini
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0 lg:grid lg:grid-cols-[1.35fr_1fr] lg:gap-0">
      {/* Kolom Kiri / Atas: Pencarian Kota + Peta Google Maps */}
      <div className="flex flex-col shrink-0 lg:h-full lg:min-h-0 border-b lg:border-b-0 lg:border-r border-[#E8E0D5]">
        {/* Bilah Pencarian Kota & Lokasi Saya */}
        <div className="bg-[#FAF8F5] px-4 py-3 border-b border-[#E8E0D5] space-y-2.5">
          <form onSubmit={handleCitySearchSubmit} className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8A7C71]" />
              <input
                type="search"
                value={cityQuery}
                onChange={(e) => {
                  setCityQuery(e.target.value);
                  if (cityError) setCityError(null);
                }}
                placeholder="Cari kota atau kawasan (mis. Bandung, Kemang)..."
                aria-label="Cari kota atau kawasan"
                className="w-full min-h-[44px] rounded-xl border border-[#DED5C9] bg-white pl-9 pr-3 text-sm text-[#1C1613] placeholder:text-[#96897E] focus:border-[#C85A17] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={searchingCity || !placesLib}
              className="min-h-[44px] px-4 rounded-xl bg-[#1C1613] text-white text-sm font-medium hover:bg-[#322823] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {searchingCity ? 'Mencari...' : 'Cari'}
            </button>

            <button
              type="button"
              onClick={requestUserLocation}
              disabled={loadingLocation || !placesLib}
              title="Gunakan lokasi saya"
              aria-label="Gunakan lokasi saya"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#DED5C9] bg-white text-[#1C1613] hover:bg-[#F2ECE4] disabled:opacity-60 transition-colors shrink-0"
            >
              {loadingLocation ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#C85A17]" />
              ) : (
                <Compass className="h-4 w-4 text-[#C85A17]" />
              )}
            </button>
          </form>

          {/* Saran kota dari Places API (New) AutocompleteSuggestion */}
          {suggestions.length > 0 && (
            <div className="rounded-xl border border-[#DED5C9] bg-white divide-y divide-[#F0EAE1] shadow-sm">
              {suggestions.map((sug) => {
                const pred = sug.placePrediction;
                if (!pred) return null;
                return (
                  <button
                    key={pred.placeId || pred.text.text}
                    type="button"
                    onClick={() => void handleSelectSuggestion(sug)}
                    className="w-full min-h-[44px] px-3.5 py-2 text-left hover:bg-[#FAF8F5] transition-colors"
                  >
                    <p className="text-sm font-semibold text-[#1C1613] truncate">
                      {pred.mainText?.text || pred.text.text}
                    </p>
                    {pred.secondaryText?.text && (
                      <p className="text-xs text-[#7A6C62] truncate">
                        {pred.secondaryText.text}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {cityError && <p className="text-xs text-[#B42318]">{cityError}</p>}

          {/* Pesan ramah jika lokasi ditolak + tombol kota cepat */}
          {locationMessage && (
            <div className="rounded-xl border border-[#E8D7C5] bg-[#F7EFE6] px-3.5 py-2.5 text-xs text-[#593D28] space-y-2">
              <p>{locationMessage}</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CITIES.map((city) => (
                  <button
                    key={city.label}
                    type="button"
                    onClick={() => {
                      setLocationMessage(null);
                      setSuggestions([]);
                      setCityQuery(city.label);
                      void loadNearbyCafes(city.lat, city.lng, city.label);
                    }}
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-[#DEC9B3] bg-white text-xs font-medium text-[#1C1613] hover:bg-[#FAF8F5] transition-colors whitespace-nowrap"
                  >
                    {city.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Kontainer Google Maps (tinggi eksplisit agar tidak kolaps 0x0) */}
        <div className="relative h-[38vh] min-h-[240px] lg:flex-1 lg:h-auto w-full bg-[#EFE9E0]">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            center={cameraCenter}
            zoom={cameraZoom}
            onCameraChanged={handleCameraChanged}
            gestureHandling="greedy"
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="h-full w-full"
          >
            {userPosition && (
              <AdvancedMarker position={userPosition} title="Lokasimu">
                <div
                  className="h-4 w-4 rounded-full bg-[#1C1613] border-2 border-white shadow-md"
                  aria-label="Lokasimu"
                />
              </AdvancedMarker>
            )}

            {cafes.map((cafe) => {
              const isSelected = cafe.id === selectedCafeId;
              return (
                <AdvancedMarker
                  key={cafe.id}
                  position={{ lat: cafe.lat, lng: cafe.lng }}
                  title={cafe.name}
                  zIndex={isSelected ? 500 : 1}
                  onClick={() => {
                    setSelectedCafeId(cafe.id);
                    setInfoWindowCafeId(cafe.id);
                  }}
                >
                  <Pin
                    background={isSelected ? '#1C1613' : '#C85A17'}
                    borderColor="#FFFFFF"
                    glyphColor="#FFFFFF"
                    scale={isSelected ? 1.15 : 0.95}
                  />
                </AdvancedMarker>
              );
            })}

            {infoWindowCafe && (
              <InfoWindow
                position={{ lat: infoWindowCafe.lat, lng: infoWindowCafe.lng }}
                onCloseClick={() => setInfoWindowCafeId(null)}
                maxWidth={240}
              >
                <div className="space-y-1.5 text-[#1C1613] pr-1">
                  <p className="text-sm font-bold leading-snug">{infoWindowCafe.name}</p>
                  {infoWindowCafe.address && (
                    <p className="text-xs text-[#6E6259] leading-snug">{infoWindowCafe.address}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectCafeToLog(infoWindowCafe.name)}
                    className="mt-1 w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-[#C85A17] text-white text-xs font-semibold hover:bg-[#B44B10] transition-colors"
                  >
                    Catat di Sini
                  </button>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>

          {/* Tombol Cari di area ini saat peta digeser */}
          {mapMovedFromQuery && !loadingCafes && placesLib && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10">
              <button
                type="button"
                onClick={handleSearchCurrentMapArea}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1C1613] text-[#FAF8F5] text-xs font-semibold shadow-md hover:bg-[#322823] transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#E87A35]" />
                <span>Cari kafe di area ini</span>
              </button>
            </div>
          )}

          {/* Indikator muat kafe */}
          {(loadingCafes || apiStatus === APILoadingStatus.LOADING) && (
            <div className="absolute top-3 left-3 z-10 rounded-xl bg-white/95 backdrop-blur-sm border border-[#E8E0D5] px-3 py-2 shadow-sm flex items-center gap-2 text-xs font-medium text-[#1C1613]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C85A17]" />
              <span>
                {apiStatus === APILoadingStatus.LOADING
                  ? 'Memuat Google Maps...'
                  : 'Mencari kafe terdekat...'}
              </span>
            </div>
          )}

          {/* Kartu ringkas kafe terpilih di atas peta (tablet/desktop) */}
          {selectedCafe && (
            <div className="hidden sm:flex absolute bottom-3 left-3 right-14 z-10 items-center justify-between gap-3 rounded-xl bg-white/95 backdrop-blur-sm border border-[#E8E0D5] px-3.5 py-2.5 shadow-sm">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1C1613] truncate">{selectedCafe.name}</p>
                <p className="text-xs text-[#6E6259] truncate">
                  {selectedCafe.address || 'Lokasi Google Maps'}
                  {selectedCafe.distanceMeters !== undefined &&
                    ` · ${formatDistanceId(selectedCafe.distanceMeters)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCafeToLog(selectedCafe.name)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#C85A17] text-white text-xs font-semibold hover:bg-[#B44B10] transition-colors whitespace-nowrap shrink-0"
              >
                Catat di Sini
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Kolom Kanan / Bawah: Daftar Kafe Terdekat */}
      <div className="flex-1 min-h-0 flex flex-col bg-[#FAF8F5]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#E8E0D5] bg-white">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#1C1613] truncate">
              {activeCenter ? `Kafe di ${activeCenter.label}` : 'Kafe Terdekat'}
            </h2>
            <p className="text-xs text-[#7A6C62] tabular-nums">
              {loadingCafes
                ? 'Mengambil daftar kafe terdekat...'
                : `${cafes.length} kafe ditemukan dalam radius 1,5 km`}
            </p>
          </div>
          {activeCenter && (
            <button
              type="button"
              onClick={() =>
                void loadNearbyCafes(activeCenter.lat, activeCenter.lng, activeCenter.label, true)
              }
              disabled={loadingCafes || !placesLib}
              aria-label="Muat ulang daftar kafe"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E8E0D5] text-[#5C5048] hover:bg-[#FAF8F5] disabled:opacity-50 transition-colors shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${loadingCafes ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          {cafeError ? (
            <div className="rounded-2xl border border-[#F2C6C2] bg-white p-4 space-y-3">
              <p className="text-sm font-semibold text-[#1C1613]">Gagal memuat daftar kafe</p>
              <p className="text-xs text-[#6E6259] leading-relaxed">{cafeError}</p>

              <form onSubmit={handleManualCafeSubmit} className="space-y-2 pt-1">
                <input
                  type="text"
                  value={manualCafeName}
                  onChange={(e) => {
                    setManualCafeName(e.target.value);
                    if (manualCafeError) setManualCafeError(null);
                  }}
                  placeholder="Atau ketik nama kafe secara manual..."
                  className="w-full min-h-[44px] rounded-xl border border-[#DED5C9] bg-[#FAF8F5] px-3 text-sm text-[#1C1613] placeholder:text-[#96897E] focus:border-[#C85A17] focus:bg-white focus:outline-none"
                />
                {manualCafeError && <p className="text-xs text-[#B42318]">{manualCafeError}</p>}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C85A17] text-white text-xs font-semibold hover:bg-[#B44B10] transition-colors"
                  >
                    Catat Kafe Manual
                  </button>
                  {activeCenter && (
                    <button
                      type="button"
                      onClick={() =>
                        void loadNearbyCafes(
                          activeCenter.lat,
                          activeCenter.lng,
                          activeCenter.label,
                          true
                        )
                      }
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-[#DED5C9] bg-white text-xs font-semibold text-[#1C1613] hover:bg-[#FAF8F5] transition-colors"
                    >
                      Coba Muat Ulang
                    </button>
                  )}
                </div>
              </form>
            </div>
          ) : !loadingCafes && cafes.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E0D5] bg-white p-5 text-center space-y-3">
              <MapPin className="h-6 w-6 text-[#8A7C71] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#1C1613]">
                  Belum ada kafe ditemukan di radius 1,5 km
                </p>
                <p className="text-xs text-[#6E6259] leading-relaxed">
                  Geser peta ke kawasan lain lalu ketuk &ldquo;Cari kafe di area ini&rdquo;, atau catat langsung nama kafemu secara manual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCafeToLog('')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1C1613] text-white text-xs font-semibold hover:bg-[#322823] transition-colors"
              >
                Input Nama Kafe Manual
              </button>
            </div>
          ) : (
            cafes.map((cafe) => {
              const isSelected = cafe.id === selectedCafeId;
              const statusLabel = formatBusinessStatusId(cafe.businessStatus);
              const metaParts: string[] = [];
              if (cafe.distanceMeters !== undefined) {
                metaParts.push(formatDistanceId(cafe.distanceMeters));
              }
              if (statusLabel) {
                metaParts.push(statusLabel);
              }
              if (cafe.address) {
                metaParts.push(cafe.address);
              }

              return (
                <div
                  key={cafe.id}
                  onClick={() => handleFocusCafeOnMap(cafe)}
                  className={`rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#C85A17] bg-white shadow-sm'
                      : 'border-[#E8E0D5] bg-white hover:border-[#CFC4B6]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[#1C1613] truncate">{cafe.name}</h3>
                      <p className="mt-1 text-xs text-[#6E6259] truncate tabular-nums">
                        {metaParts.length > 0 ? metaParts.join(' · ') : 'Kafe terdekat'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCafeToLog(cafe.name);
                      }}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#DED5C9] text-xs font-semibold text-[#1C1613] hover:bg-[#1C1613] hover:text-white hover:border-[#1C1613] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Catat</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}

          <p className="pt-2 pb-4 text-[11px] text-[#8A7C71] text-center leading-relaxed">
            Lokasi hanya dipakai untuk mencari kafe terdekat dan tidak disimpan di catatan atau Kartu Ngopi.
          </p>
        </div>
      </div>
    </div>
  );
}
