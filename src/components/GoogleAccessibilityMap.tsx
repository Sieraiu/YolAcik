import React, { Component, useState, useEffect, useMemo } from 'react';
import { 
  APIProvider, 
  Map, 
  AdvancedMarker, 
  InfoWindow, 
  Pin 
} from '@vis.gl/react-google-maps';
import { 
  X, 
  Filter, 
  MapPin, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  CheckSquare, 
  Square,
  Navigation,
  Info
} from 'lucide-react';

export interface AccessibilityRecord {
  MekanAdi: string;
  Konum: string;
  Kaldirimlar: boolean;
  Rampalar: boolean;
  KapilarveKoridorlar: boolean;
  Merdiven: boolean;
  Asansor: boolean;
  Tekkat: boolean;
  EngelliTuvaleti: boolean;
  BilgilendirmeYazisi: boolean;
  lat?: number;
  lng?: number;
  geocodingFailed?: boolean;
}

export const CRITERIA_CONFIG: { key: keyof Omit<AccessibilityRecord, 'MekanAdi' | 'Konum' | 'lat' | 'lng' | 'geocodingFailed'>; label: string }[] = [
  { key: 'Kaldirimlar', label: 'Erişilebilir Kaldırımlar' },
  { key: 'Rampalar', label: 'Erişim Rampaları' },
  { key: 'KapilarveKoridorlar', label: 'Geniş Kapı & Koridorlar' },
  { key: 'Merdiven', label: 'Merdivensiz / Asansörlü Giriş' },
  { key: 'Asansor', label: 'Engelli Asansörü' },
  { key: 'Tekkat', label: 'Tek Kat / Düz Zemin' },
  { key: 'EngelliTuvaleti', label: 'Engelli Tuvaleti' },
  { key: 'BilgilendirmeYazisi', label: 'Braille / Sesli Bilgilendirme' },
];

const ESKISEHIR_CENTER = { lat: 39.7767, lng: 30.5206 };

const PRE_GEOCODED_CACHE: Record<string, { lat: number; lng: number }> = {
  "Eskibağlar, Yücel Sk. No:8, 26170 Tepebaşı/Eskişehir": { lat: 39.7845, lng: 30.5085 },
  "Eskibağlar, Üniversite Cde. No:21, 26170 Tepebaşı/Eskişehir": { lat: 39.7818, lng: 30.5098 },
  "Şarkiye, Şarkiye Mah. KuruMüze Sk. No:2, 26030 Odunpazarı/Eskişehir": { lat: 39.7610, lng: 30.5262 },
  "İstiklal, Porsuk Bulvarı No:1, 26010 Odunpazarı/Eskişehir": { lat: 39.7732, lng: 30.5180 },
  "Hoşnudiye, Porsuk Bulvarı, 26130 Tepebaşı/Eskişehir": { lat: 39.7750, lng: 30.5150 },
  "Sazova, Ulusal Egemenlik Blv., 26150 Tepebaşı/Eskişehir": { lat: 39.7680, lng: 30.4730 },
  "Paşa, Koca Müftü Sk. No:12, 26030 Odunpazarı/Eskişehir": { lat: 39.7600, lng: 30.5280 },
  "Hoşnudiye, İstasyon Cd., 26130 Tepebaşı/Eskişehir": { lat: 39.7780, lng: 30.5120 },
};

interface MapErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface MapErrorBoundaryState {
  hasError: boolean;
}

class MapErrorBoundary extends Component<MapErrorBoundaryProps, MapErrorBoundaryState> {
  constructor(props: MapErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): MapErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: any) {
    console.warn('[Google Maps Render Exception]', error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export const GoogleAccessibilityMapContent: React.FC<{
  apiKey: string;
  rawKey?: string;
}> = ({ apiKey, rawKey = '' }) => {
  const [data, setData] = useState<AccessibilityRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedRecord, setSelectedRecord] = useState<AccessibilityRecord | null>(null);
  const [mapAuthError, setMapAuthError] = useState<boolean>(false);
  const [selectedFilters, setSelectedFilters] = useState<Record<string, boolean>>({
    Kaldirimlar: false,
    Rampalar: false,
    KapilarveKoridorlar: false,
    Merdiven: false,
    Asansor: false,
    Tekkat: false,
    EngelliTuvaleti: false,
    BilgilendirmeYazisi: false,
  });
  const [filterPanelOpen, setFilterPanelOpen] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    (window as any).gm_authFailure = () => {
      console.warn('[Google Maps Auth Warning] Google Maps API anahtarı geçersiz veya kısıtlı.');
      setMapAuthError(true);
    };
  }, []);

  const handleOpenDirections = (record: AccessibilityRecord, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const query = encodeURIComponent(`${record.MekanAdi}, ${record.Konum}, Eskişehir`);
    const destination = record.lat && record.lng ? `${record.lat},${record.lng}` : query;
    const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
    window.open(dirUrl, '_blank', 'noopener,noreferrer');
  };

  const getTrueCount = (item: AccessibilityRecord) => {
    return CRITERIA_CONFIG.reduce((count, c) => (item[c.key] ? count + 1 : count), 0);
  };

  const getMarkerBadgeInfo = (count: number) => {
    if (count >= 5) {
      return {
        bg: 'bg-emerald-600',
        text: 'text-emerald-700',
        border: 'border-emerald-500',
        pinBg: '#10B981',
        glyphColor: '#FFFFFF',
        label: '🟢 Yüksek (%80+)',
      };
    }
    if (count >= 2) {
      return {
        bg: 'bg-amber-500',
        text: 'text-amber-700',
        border: 'border-amber-500',
        pinBg: '#F59E0B',
        glyphColor: '#FFFFFF',
        label: '🟡 Orta (%50-%79)',
      };
    }
    return {
      bg: 'bg-rose-600',
      text: 'text-rose-700',
      border: 'border-rose-500',
      pinBg: '#EF4444',
      glyphColor: '#FFFFFF',
      label: '🔴 Kısıtlı (<%50)',
    };
  };

  useEffect(() => {
    const fetchDataAndGeocode = async () => {
      setLoading(true);
      try {
        let records: AccessibilityRecord[] = [];
        
        // Try to fetch from public folder first
        try {
          const response = await fetch('/erisilebilirlik_verileri.json');
          if (response.ok) {
            records = await response.json();
            console.log('Loaded data from public folder:', records.length, 'records');
          }
        } catch (e) {
          console.warn('Could not fetch from public folder:', e);
        }

        // If no records, use hardcoded fallback data
        if (records.length === 0) {
          records = [
            {
              MekanAdi: "Eskişehir Büyükşehir Belediyesi Haller Gençlik Merkezi",
              Konum: "Eskibağlar, Yücel Sk. No:8, 26170 Tepebaşı/Eskişehir",
              Kaldirimlar: true,
              Rampalar: true,
              KapilarveKoridorlar: true,
              Merdiven: false,
              Asansor: true,
              Tekkat: false,
              EngelliTuvaleti: true,
              BilgilendirmeYazisi: true
            },
            {
              MekanAdi: "Espark Alışveriş Merkezi",
              Konum: "Eskibağlar, Üniversite Cde. No:21, 26170 Tepebaşı/Eskişehir",
              Kaldirimlar: true,
              Rampalar: true,
              KapilarveKoridorlar: true,
              Merdiven: true,
              Asansor: true,
              Tekkat: false,
              EngelliTuvaleti: true,
              BilgilendirmeYazisi: true
            },
            {
              MekanAdi: "Odunpazarı Modern Müze (OMM)",
              Konum: "Şarkiye, Şarkiye Mah. KuruMüze Sk. No:2, 26030 Odunpazarı/Eskişehir",
              Kaldirimlar: true,
              Rampalar: true,
              KapilarveKoridorlar: true,
              Merdiven: true,
              Asansor: true,
              Tekkat: false,
              EngelliTuvaleti: true,
              BilgilendirmeYazisi: true
            },
            {
              MekanAdi: "Kanatlı Alışveriş Merkezi",
              Konum: "İstiklal, Porsuk Bulvarı No:1, 26010 Odunpazarı/Eskişehir",
              Kaldirimlar: true,
              Rampalar: true,
              KapilarveKoridorlar: true,
              Merdiven: false,
              Asansor: true,
              Tekkat: false,
              EngelliTuvaleti: true,
              BilgilendirmeYazisi: false
            },
            {
              MekanAdi: "Porsuk Çayı Cafe & Barlar Sokağı",
              Konum: "Hoşnudiye, Porsuk Bulvarı, 26130 Tepebaşı/Eskişehir",
              Kaldirimlar: true,
              Rampalar: true,
              KapilarveKoridorlar: true,
              Merdiven: false,
              Asansor: false,
              Tekkat: true,
              EngelliTuvaleti: false,
              BilgilendirmeYazisi: false
            },
            {
              MekanAdi: "Sazova Bilim Sanat ve Kültür Parkı",
              Konum: "Sazova, Ulusal Egemenlik Blv., 26150 Tepebaşı/Eskişehir",
              Kaldirimlar: true,
              Rampalar: true,
              KapilarveKoridorlar: true,
              Merdiven: false,
              Asansor: true,
              Tekkat: true,
              EngelliTuvaleti: true,
              BilgilendirmeYazisi: true
            },
            {
              MekanAdi: "Tarihi Odunpazarı Evleri Cafe",
              Konum: "Paşa, Koca Müftü Sk. No:12, 26030 Odunpazarı/Eskişehir",
              Kaldirimlar: false,
              Rampalar: false,
              KapilarveKoridorlar: false,
              Merdiven: true,
              Asansor: false,
              Tekkat: false,
              EngelliTuvaleti: false,
              BilgilendirmeYazisi: false
            },
            {
              MekanAdi: "Eskişehir Tren Garı Restoranı",
              Konum: "Hoşnudiye, İstasyon Cd., 26130 Tepebaşı/Eskişehir",
              Kaldirimlar: true,
              Rampalar: true,
              KapilarveKoridorlar: true,
              Merdiven: false,
              Asansor: false,
              Tekkat: true,
              EngelliTuvaleti: true,
              BilgilendirmeYazisi: true
            }
          ];
          console.log('Using fallback hardcoded data:', records.length, 'records');
        }

        const resolvedRecords: AccessibilityRecord[] = [];

        for (const record of records) {
          let lat = record.lat;
          let lng = record.lng;

          if (!lat || !lng) {
            const cached = PRE_GEOCODED_CACHE[record.Konum];
            if (cached) {
              lat = cached.lat;
              lng = cached.lng;
            }
          }

          if ((!lat || !lng) && apiKey) {
            try {
              const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
                record.Konum + ', Eskişehir, Turkey'
              )}&key=${apiKey}`;
              const geoRes = await fetch(geocodeUrl);
              const geoJson = await geoRes.json();

              if (geoJson.status === 'OK' && geoJson.results?.[0]?.geometry?.location) {
                lat = geoJson.results[0].geometry.location.lat;
                lng = geoJson.results[0].geometry.location.lng;
              }
            } catch (err) {
              console.warn(`Geocoding error for ${record.Konum}:`, err);
            }
          }

          if (lat && lng) {
            resolvedRecords.push({ ...record, lat, lng });
          }
        }

        console.log('Resolved records:', resolvedRecords.length);
        setData(resolvedRecords);
      } catch (error) {
        console.error('Data fetch error:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDataAndGeocode();
  }, [apiKey]);

  const filteredData = useMemo(() => {
    const activeKeys = Object.entries(selectedFilters)
      .filter(([_, isActive]) => isActive)
      .map(([key]) => key as keyof AccessibilityRecord);

    return data.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = item.MekanAdi.toLowerCase().includes(q);
        const addressMatch = item.Konum.toLowerCase().includes(q);
        if (!nameMatch && !addressMatch) return false;
      }

      for (const key of activeKeys) {
        if (!item[key]) return false;
      }

      return true;
    });
  }, [data, selectedFilters, searchQuery]);

  const activeFilterCount = Object.values(selectedFilters).filter(Boolean).length;

  const toggleFilter = (key: string) => {
    setSelectedFilters((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const clearAllFilters = () => {
    setSelectedFilters({
      Kaldirimlar: false,
      Rampalar: false,
      KapilarveKoridorlar: false,
      Merdiven: false,
      Asansor: false,
      Tekkat: false,
      EngelliTuvaleti: false,
      BilgilendirmeYazisi: false,
    });
    setSearchQuery('');
  };

  return (
    <div className="relative w-full h-full bg-slate-100 flex flex-col overflow-hidden font-sans">
      <div className="relative w-full h-full flex-1">
        {apiKey && !mapAuthError ? (
          <MapErrorBoundary fallback={
            <div className="w-full h-full flex items-center justify-center p-4 bg-slate-100">
              <div className="text-center text-slate-700 bg-white rounded-xl p-6 shadow-lg">
                <p className="font-bold text-lg mb-2">Harita Yükleme Hatası</p>
                <p className="text-sm">Lütfen Google Cloud Console'da "Maps JavaScript API" aktif olduğundan emin olun.</p>
              </div>
            </div>
          }>
            <APIProvider apiKey={apiKey}>
              <Map
                defaultCenter={ESKISEHIR_CENTER}
                defaultZoom={13.5}
                gestureHandling="greedy"
                disableDefaultUI={false}
                className="w-full h-full"
                style={{ width: '100%', height: '100%' }}
              >
              {filteredData.map((record, index) => {
                if (!record.lat || !record.lng) return null;
                const trueCount = getTrueCount(record);
                const colorInfo = getMarkerBadgeInfo(trueCount);

                return (
                  <AdvancedMarker
                    key={index}
                    position={{ lat: record.lat, lng: record.lng }}
                    onClick={() => setSelectedRecord(record)}
                  >
                    <Pin
                      background={colorInfo.pinBg}
                      borderColor="#FFFFFF"
                      glyphColor={colorInfo.glyphColor}
                    />
                  </AdvancedMarker>
                );
              })}

              {selectedRecord && selectedRecord.lat && selectedRecord.lng && (
                <InfoWindow
                  position={{ lat: selectedRecord.lat, lng: selectedRecord.lng }}
                  onCloseClick={() => setSelectedRecord(null)}
                  pixelOffset={[0, -30]}
                >
                  <div className="p-1 max-w-xs sm:max-w-sm text-gray-900 font-sans">
                    <div className="border-b pb-2 mb-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-sm text-gray-900 leading-snug">
                          {selectedRecord.MekanAdi}
                        </h3>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-black rounded-full text-white whitespace-nowrap ${
                            getMarkerBadgeInfo(getTrueCount(selectedRecord)).bg
                          }`}
                        >
                          {getTrueCount(selectedRecord)} / 8 Kriter
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-600 flex items-start gap-1 mt-1 leading-tight">
                        <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                        <span>{selectedRecord.Konum}</span>
                      </p>
                    </div>

                    <div className="space-y-1 my-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                        Erişilebilirlik Kriterleri
                      </div>
                      <div className="grid grid-cols-1 gap-1 text-xs">
                        {CRITERIA_CONFIG.map(({ key, label }) => {
                          const isTrue = Boolean(selectedRecord[key]);
                          return (
                            <div
                              key={key}
                              className={`flex items-center justify-between p-1.5 rounded-lg border text-[11px] font-medium ${
                                isTrue
                                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                                  : 'bg-rose-50/50 border-rose-100 text-rose-900 opacity-75'
                              }`}
                            >
                              <span className="flex items-center gap-1.5 truncate">
                                <span>{isTrue ? '✅' : '❌'}</span>
                                <span className="truncate">{label}</span>
                              </span>
                              <span className="font-bold text-[10px] shrink-0">
                                {isTrue ? 'Var' : 'Yok'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-2 border-t mt-2 flex items-center justify-between text-[11px]">
                      <button
                        onClick={(e) => handleOpenDirections(selectedRecord, e)}
                        className="text-[#009688] font-bold hover:underline flex items-center gap-1 cursor-pointer bg-transparent border-none p-0"
                      >
                        <Navigation className="w-3.5 h-3.5 text-[#009688]" />
                        <span>Yol Tarifi Al</span>
                      </button>
                      <span className="text-gray-400 text-[10px]">Eskişehir Veri Seti</span>
                    </div>
                  </div>
                </InfoWindow>
              )}
            </Map>
          </APIProvider>
        </MapErrorBoundary>
        ) : (
          <div className="relative w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 overflow-hidden select-none flex items-center justify-center">
            <svg className="absolute inset-0 w-full h-full opacity-20 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#0F172A" strokeWidth="0.5"/>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />
            </svg>

            <div className="relative z-10 text-center px-4 max-w-md">
              <div className="mb-4">
                <div className="w-16 h-16 mx-auto bg-gradient-to-br from-teal-400 to-teal-600 rounded-full flex items-center justify-center">
                  <MapPin className="w-8 h-8 text-white" />
                </div>
              </div>
              <h2 className="font-bold text-2xl text-slate-900 mb-2">Google Harita Modu</h2>
              <p className="text-slate-600 text-sm mb-4">
                {rawKey && !rawKey.trim().startsWith('AIzaSy')
                  ? 'Geçersiz API Key formatı. "AIzaSy" ile başlamalıdır.'
                  : mapAuthError
                  ? 'Google Maps API anahtarı reddedildi. Lütfen API'nin aktif olduğunu kontrol edin.'
                  : 'Canlı haritayı görmek için Settings ⚙️ > Secrets menüsüne GOOGLE_MAPS_PLATFORM_KEY ekleyin.'}
              </p>
              <div className="space-y-2">
                {filteredData.length > 0 && (
                  <p className="text-xs text-slate-500 bg-white rounded-lg p-2">
                    ✅ {filteredData.length} mekan yüklendi - Harita etkinleştirildiğinde gösterilecektir
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="absolute top-3 left-3 right-3 z-20 max-w-lg mx-auto">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-gray-200/90 shadow-lg overflow-hidden">
            <div className="p-2.5 flex items-center justify-between gap-2 border-b border-gray-100">
              <div className="flex-1 flex items-center gap-2 bg-gray-100/80 px-3 py-1.5 rounded-xl">
                <Search className="w-4 h-4 text-gray-400 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Mekan veya adres ara..."
                  className="w-full bg-transparent text-xs text-gray-900 font-medium focus:outline-none"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="text-gray-400 hover:text-gray-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                onClick={() => setFilterPanelOpen(!filterPanelOpen)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeFilterCount > 0
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filtrele ({activeFilterCount})</span>
                {filterPanelOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {filterPanelOpen && (
              <div className="p-3 bg-slate-50/90 border-b border-gray-100 space-y-2 animate-in fade-in duration-200">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-gray-700 flex items-center gap-1">
                    <span>Erişilebilirlik Kriterleri</span>
                    <span className="text-[10px] text-gray-500 font-normal">(Çoklu Seçim - VE Mantığı)</span>
                  </span>
                  {activeFilterCount > 0 && (
                    <button
                      onClick={clearAllFilters}
                      className="text-teal-700 hover:text-teal-900 font-bold underline cursor-pointer"
                    >
                      Temizle
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-2 gap-1.5">
                  {CRITERIA_CONFIG.map(({ key, label }) => {
                    const checked = Boolean(selectedFilters[key]);
                    return (
                      <label
                        key={key}
                        onClick={() => toggleFilter(key)}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer select-none transition-all ${
                          checked
                            ? 'bg-teal-50 border-teal-300 text-teal-950 font-bold shadow-2xs'
                            : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-teal-600 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-gray-400 shrink-0" />
                        )}
                        <span className="truncate text-[11px]">{label}</span>
                      </label>
                    );
                  })}
                </div>

                <div className="pt-2 flex items-center justify-between text-[10px] text-gray-600 font-medium border-t border-gray-200/60">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" /> 🟢 5+ Kriter
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-amber-500" /> 🟡 2-4 Kriter
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-rose-500" /> 🔴 0-1 Kriter
                  </span>
                  <span className="font-bold text-gray-800">
                    {filteredData.length} Mekan
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const GoogleAccessibilityMap: React.FC = () => {
  const rawKey =
    (process.env.GOOGLE_MAPS_PLATFORM_KEY as string) ||
    (process.env.GOOGLE_MAPS_API_KEY as string) ||
    (process.env.VITE_GOOGLE_MAPS_PLATFORM_KEY as string) ||
    (process.env.VITE_GOOGLE_MAPS_API_KEY as string) ||
    ((import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY as string) ||
    ((import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY as string) ||
    '';

  const cleanKey = rawKey.trim();
  const isValidGoogleKey = cleanKey.startsWith('AIzaSy') && cleanKey.length >= 30;

  return <GoogleAccessibilityMapContent apiKey={isValidGoogleKey ? cleanKey : ''} rawKey={rawKey} />;
};
