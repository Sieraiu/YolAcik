import React, { Component, useState, useEffect, useMemo } from 'react';
import { 
  APIProvider, 
  Map, 
  AdvancedMarker, 
  InfoWindow, 
  Pin 
} from '@vis.gl/react-google-maps';
import { 
  Check, 
  X, 
  Filter, 
  MapPin, 
  AlertTriangle, 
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
  // Resolved coordinates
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

// Eskişehir center default coordinates
const ESKISEHIR_CENTER = { lat: 39.7767, lng: 30.5206 };

// Pre-geocoded coordinates for standard Eskişehir locations as fallback cache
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

// Error Boundary to prevent full app white-screen crash if Google Maps API throws an uncaught error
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

  // Handle Google Maps API key authentication failure gracefully
  useEffect(() => {
    (window as any).gm_authFailure = () => {
      console.warn('[Google Maps Auth Warning] Google Maps API anahtarı geçersiz veya kısıtlı.');
      setMapAuthError(true);
    };
  }, []);

  // Open directions in Google Maps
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

  // Calculate True Criteria Count (out of 8)
  const getTrueCount = (item: AccessibilityRecord) => {
    return CRITERIA_CONFIG.reduce((count, c) => (item[c.key] ? count + 1 : count), 0);
  };

  // Get Marker Color Class & Pin Color based on 5+ (Green), 2-4 (Yellow), 0-1 (Red)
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

  // 1. Fetch JSON data & Perform Geocoding
  useEffect(() => {
    const fetchDataAndGeocode = async () => {
      setLoading(true);
      try {
        const response = await fetch('/erisilebilirlik_verileri.json');
        let records: AccessibilityRecord[] = [];
        if (response.ok) {
          records = await response.json();
        } else {
          // Fallback import if static fetch fails
          const importedData = await import('../data/erisilebilirlik_verileri.json');
          records = importedData.default || importedData;
        }

        const resolvedRecords: AccessibilityRecord[] = [];

        for (const record of records) {
          let lat = record.lat;
          let lng = record.lng;

          // Check if address matches pre-geocoded cache
          if (!lat || !lng) {
            const cached = PRE_GEOCODED_CACHE[record.Konum];
            if (cached) {
              lat = cached.lat;
              lng = cached.lng;
            }
          }

          // Dynamic Geocoding via Google Geocoding API if API key is present and not cached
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
              } else {
                console.warn(`[Google Geocoding Warning] Konum çözümlenemedi: "${record.Konum}" - Status: ${geoJson.status}`);
              }
            } catch (err) {
              console.warn(`[Google Geocoding Warning] Konum çözümlenirken hata oluştu (${record.Konum}):`, err);
            }
          }

          if (lat && lng) {
            resolvedRecords.push({ ...record, lat, lng });
          } else {
            console.warn(`[Google Maps Warning] Adresten lat/lng bilgisi çözümlenemediği için mekan atlandı: "${record.MekanAdi}" (${record.Konum})`);
          }
        }

        setData(resolvedRecords);
      } catch (error) {
        console.error('Erişilebilirlik verileri yüklenirken hata oluştu:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDataAndGeocode();
  }, [apiKey]);

  // 2. Filter logic with AND operation across selected checkboxes
  const filteredData = useMemo(() => {
    const activeKeys = Object.entries(selectedFilters)
      .filter(([_, isActive]) => isActive)
      .map(([key]) => key as keyof AccessibilityRecord);

    return data.filter((item) => {
      // Name or address search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = item.MekanAdi.toLowerCase().includes(q);
        const addressMatch = item.Konum.toLowerCase().includes(q);
        if (!nameMatch && !addressMatch) return false;
      }

      // AND Logic for accessibility criteria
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
    <div className="relative w-full h-[calc(100vh-140px)] min-h-[550px] bg-slate-100 flex flex-col overflow-hidden font-sans">
      {/* MAP VIEW CONTAINER */}
      <div className="relative w-full h-full flex-1">
        {apiKey && !mapAuthError ? (
          <MapErrorBoundary fallback={<div className="p-4 text-center text-slate-700 bg-slate-100 rounded-xl">Harita yüklenirken bir hata oluştu. Lütfen Google Cloud Console'da "Maps JavaScript API" ve "Geocoding API" servislerinin etkin olduğundan emin olun.</div>}>
            <APIProvider apiKey={apiKey}>
              <Map
                defaultCenter={ESKISEHIR_CENTER}
                defaultZoom={13.5}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                disableDefaultUI={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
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

              {/* InfoWindow on Marker Click */}
              {selectedRecord && selectedRecord.lat && selectedRecord.lng && (
                <InfoWindow
                  position={{ lat: selectedRecord.lat, lng: selectedRecord.lng }}
                  onCloseClick={() => setSelectedRecord(null)}
                  pixelOffset={[0, -30]}
                >
                  <div className="p-1 max-w-xs sm:max-w-sm text-gray-900 font-sans">
                    {/* Header */}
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

                    {/* 8 Criteria Check List with ✅ and ❌ */}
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

                    {/* Action Link */}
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
          /* Interactive Map Canvas Fallback when API key is not configured or failed auth */
          <div className="relative w-full h-full bg-[#E5E9EC] overflow-hidden select-none">
            {/* Vector Stream Pattern */}
            <svg className="absolute inset-0 w-full h-full opacity-40 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M -50 180 C 120 160, 220 280, 380 220 C 500 180, 600 320, 800 290"
                fill="none"
                stroke="#81D4FA"
                strokeWidth="32"
                strokeLinecap="round"
              />
              <path d="M 0 300 L 800 100" stroke="#FFFFFF" strokeWidth="18" opacity="0.8" />
              <path d="M 200 0 L 300 600" stroke="#FFFFFF" strokeWidth="16" opacity="0.8" />
            </svg>

            {/* Info Banner when API key is missing or invalid */}
            {!selectedRecord && (
              <div className="absolute bottom-3 left-3 right-3 max-w-md mx-auto bg-slate-900/95 text-white rounded-xl p-3 text-[11px] shadow-lg border border-slate-700/60 backdrop-blur-md flex items-start gap-2.5 z-20">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="leading-tight space-y-1">
                  <div className="font-bold text-amber-300">
                    {rawKey && !rawKey.trim().startsWith('AIzaSy')
                      ? 'Geçersiz Key Formatı (AIzaSy ile başlamalı)'
                      : mapAuthError
                      ? 'Google Maps API Anahtarı Reddedildi'
                      : 'Google Maps Etkileşimli Mod'}
                  </div>
                  <div className="text-slate-200">
                    {rawKey && !rawKey.trim().startsWith('AIzaSy')
                      ? 'Girdiğiniz secret değeri ("' + rawKey.substring(0, 10) + '...") bir Google Maps API anahtarı değil. Google Cloud Console\'dan alacağınız anahtar "AIzaSy..." ile başlar.'
                      : mapAuthError
                      ? 'Girilen Google Maps API anahtarında "Maps JavaScript API" ve "Geocoding API" servislerinin Google Cloud Console üzerinden aktif olduğundan emin olun.'
                      : 'Canlı haritayı etkinleştirmek için Settings ⚙️ > Secrets menüsüne GOOGLE_MAPS_PLATFORM_KEY ekleyebilirsiniz. Etkileşimli harita ve Yol Tarifi butonları şu an aktif.'}
                  </div>
                </div>
              </div>
            )}

            {/* Custom Interactive Markers for Fallback Canvas */}
            {filteredData.map((record, index) => {
              if (!record.lat || !record.lng) return null;
              const leftPercent = Math.min(88, Math.max(10, ((record.lng - 30.46) / 0.08) * 100));
              const topPercent = Math.min(85, Math.max(12, (1 - (record.lat - 39.74) / 0.05) * 100));
              const trueCount = getTrueCount(record);
              const badge = getMarkerBadgeInfo(trueCount);
              const isSelected = selectedRecord?.MekanAdi === record.MekanAdi;

              return (
                <div
                  key={index}
                  onClick={() => setSelectedRecord(record)}
                  style={{ left: `${leftPercent}%`, top: `${topPercent}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer z-10 transition-transform hover:scale-110 active:scale-95 group"
                >
                  <div className="relative flex flex-col items-center">
                    <div
                      className={`px-2 py-1 rounded-xl text-[11px] font-black text-white shadow-md flex items-center gap-1 ${
                        badge.bg
                      } ${isSelected ? 'ring-4 ring-teal-400 scale-110 z-20' : ''}`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{trueCount}/8</span>
                    </div>
                    <div className={`w-2 h-2 rotate-45 -mt-1 ${badge.bg}`} />
                  </div>
                </div>
              );
            })}

            {/* Simulated InfoWindow Overlay for Fallback Canvas */}
            {selectedRecord && (
              <div className="absolute bottom-6 left-4 right-4 max-w-sm mx-auto bg-white rounded-2xl p-4 shadow-xl border border-gray-200 z-30 animate-in fade-in slide-in-from-bottom-3 duration-200">
                <div className="flex items-start justify-between gap-2 border-b pb-2">
                  <div>
                    <h3 className="font-bold text-sm text-gray-900">{selectedRecord.MekanAdi}</h3>
                    <p className="text-xs text-gray-500 mt-0.5">{selectedRecord.Konum}</p>
                  </div>
                  <button
                    onClick={() => setSelectedRecord(null)}
                    className="p-1 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 my-3">
                  {CRITERIA_CONFIG.map(({ key, label }) => {
                    const isTrue = Boolean(selectedRecord[key]);
                    return (
                      <div
                        key={key}
                        className={`flex items-center gap-1.5 p-1.5 rounded-lg border text-[11px] font-medium ${
                          isTrue ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-100 text-rose-800'
                        }`}
                      >
                        <span>{isTrue ? '✅' : '❌'}</span>
                        <span className="truncate">{label}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="font-bold text-teal-700">
                    Toplam {getTrueCount(selectedRecord)} / 8 Kriter
                  </span>
                  <button
                    onClick={(e) => handleOpenDirections(selectedRecord, e)}
                    className="px-3 py-1.5 bg-teal-600 text-white rounded-lg font-bold text-[11px] hover:bg-teal-700 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Yol Tarifi Al</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TOP FILTER PANEL OVERLAY */}
        <div className="absolute top-3 left-3 right-3 z-20 max-w-lg mx-auto">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-gray-200/90 shadow-lg overflow-hidden">
            {/* Header / Search & Toggle Bar */}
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

            {/* Checkbox Filter Grid (AND Logic) */}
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
                      Filtreleri Temizle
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

                {/* Legend Bar */}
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
                    Sonuç: {filteredData.length} Mekan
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
  // Valid Google Maps API keys always start with AIzaSy
  const isValidGoogleKey = cleanKey.startsWith('AIzaSy') && cleanKey.length >= 30;

  return <GoogleAccessibilityMapContent apiKey={isValidGoogleKey ? cleanKey : ''} rawKey={rawKey} />;
};
