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
  Search, 
  ChevronDown, 
  ChevronUp, 
  CheckSquare, 
  Square,
  Navigation,
  Info,
  List,
  Layers,
  RefreshCw,
  Sparkles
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
}

export const CRITERIA_CONFIG: { key: keyof Omit<AccessibilityRecord, 'MekanAdi' | 'Konum' | 'lat' | 'lng'>; label: string }[] = [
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

// Precise geocoded coordinates for Eskişehir dataset locations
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

// Global Error Boundary to guarantee zero white screens
interface ErrorBoundaryState {
  hasError: boolean;
  errorMsg?: string;
}

class GlobalMapErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: any): ErrorBoundaryState {
    return { hasError: true, errorMsg: error?.message || 'Bilinmeyen hata' };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('[Map ErrorBoundary Captured]', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-3 my-4 max-w-md mx-auto">
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-100">
            <Info className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-sm text-slate-800">Harita Yükleme Hatası</h3>
          <p className="text-xs text-slate-500">
            Harita bileşeni yüklenirken geçici bir sorun oluştu.
          </p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
          >
            Yeniden Dene
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const GoogleAccessibilityMapInner: React.FC = () => {
  const [data, setData] = useState<AccessibilityRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<AccessibilityRecord | null>(null);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [mapAuthError, setMapAuthError] = useState<boolean>(false);
  const [filterPanelOpen, setFilterPanelOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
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

  // Check API Key
  const rawKey = ((import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY as string) || '';
  const cleanKey = rawKey.trim();
  const isValidGoogleKey = cleanKey.startsWith('AIzaSy') && cleanKey.length >= 30;

  useEffect(() => {
    (window as any).gm_authFailure = () => {
      console.warn('[Google Maps Auth] API anahtarı doğrulanamadı.');
      setMapAuthError(true);
    };
  }, []);

  useEffect(() => {
    const fetchRecords = async () => {
      setLoading(true);
      setErrorText(null);
      try {
        const response = await fetch('/erisilebilirlik_verileri.json');
        if (!response.ok) {
          throw new Error('Erişilebilirlik verileri yüklenemedi');
        }
        const records: AccessibilityRecord[] = await response.json();
        const resolved: AccessibilityRecord[] = records.map((record) => {
          const cached = PRE_GEOCODED_CACHE[record.Konum] || ESKISEHIR_CENTER;
          return {
            ...record,
            lat: record.lat || cached.lat,
            lng: record.lng || cached.lng,
          };
        });
        setData(resolved);
      } catch (err: any) {
        console.error('Fetch error:', err);
        setErrorText('Erişilebilirlik verileri yüklenemedi');
      } finally {
        setLoading(false);
      }
    };

    fetchRecords();
  }, []);

  const getTrueCount = (item: AccessibilityRecord) => {
    return CRITERIA_CONFIG.reduce((count, c) => (item[c.key] ? count + 1 : count), 0);
  };

  const getBadgeInfo = (count: number) => {
    if (count >= 5) {
      return {
        bg: 'bg-emerald-600',
        text: 'text-emerald-700',
        border: 'border-emerald-500',
        pinBg: '#10B981',
        label: '🔴 Yüksek (%80+)',
      };
    }
    if (count >= 2) {
      return {
        bg: 'bg-amber-500',
        text: 'text-amber-700',
        border: 'border-amber-500',
        pinBg: '#F59E0B',
        label: '🟡 Orta (%50-%79)',
      };
    }
    return {
      bg: 'bg-rose-600',
      text: 'text-rose-700',
      border: 'border-rose-500',
      pinBg: '#EF4444',
      label: '🔴 Kısıtlı (<%50)',
    };
  };

  const filteredData = useMemo(() => {
    const activeKeys = Object.entries(selectedFilters)
      .filter(([_, isActive]) => isActive)
      .map(([key]) => key as keyof AccessibilityRecord);

    return data.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = item.MekanAdi?.toLowerCase().includes(q);
        const addressMatch = item.Konum?.toLowerCase().includes(q);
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

  const handleOpenDirections = (record: AccessibilityRecord, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const query = encodeURIComponent(`${record.MekanAdi}, ${record.Konum}, Eskişehir`);
    const destination = record.lat && record.lng ? `${record.lat},${record.lng}` : query;
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${destination}`, '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return (
      <div className="w-full h-[550px] bg-slate-100 rounded-3xl flex flex-col items-center justify-center p-6 text-center gap-3">
        <RefreshCw className="w-8 h-8 text-teal-600 animate-spin" />
        <div className="font-bold text-sm text-slate-700">Erişilebilirlik Verileri Yükleniyor...</div>
        <p className="text-xs text-slate-400">Eskişehir engelsiz mekân haritası hazırlanıyor</p>
      </div>
    );
  }

  if (errorText && data.length === 0) {
    return (
      <div className="w-full h-[550px] bg-slate-100 rounded-3xl flex flex-col items-center justify-center p-6 text-center gap-3">
        <div className="w-12 h-12 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center border border-red-100">
          <X className="w-6 h-6" />
        </div>
        <div className="font-bold text-sm text-slate-800">{errorText}</div>
        <button
          onClick={() => window.location.reload()}
          className="mt-2 px-4 py-2 bg-teal-700 text-white font-bold text-xs rounded-xl shadow-xs"
        >
          Yeniden Dene
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[calc(100vh-140px)] min-h-[550px] bg-slate-100 flex flex-col overflow-hidden font-sans rounded-3xl border border-slate-200/80 shadow-xs">
      {/* Control Bar Header */}
      <div className="bg-white px-3 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 z-20">
        <div className="flex-1 flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200/60">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Mekân veya adres ara..."
            className="w-full bg-transparent text-xs text-slate-800 font-medium focus:outline-none"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          onClick={() => setFilterPanelOpen(!filterPanelOpen)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
            activeFilterCount > 0
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Filtre ({activeFilterCount})</span>
          {filterPanelOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        <button
          onClick={() => setViewMode(viewMode === 'map' ? 'list' : 'map')}
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
          title={viewMode === 'map' ? 'Liste Görünümü' : 'Harita Görünümü'}
        >
          {viewMode === 'map' ? <List className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
        </button>
      </div>

      {/* Filter Checkboxes Accordion */}
      {filterPanelOpen && (
        <div className="bg-white p-3 border-b border-slate-200 space-y-2 z-20 animate-in fade-in duration-150">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-700">Erişilebilirlik Kriterleri</span>
            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="text-teal-700 hover:text-teal-900 font-bold underline cursor-pointer"
              >
                Tümünü Temizle
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {CRITERIA_CONFIG.map(({ key, label }) => {
              const checked = Boolean(selectedFilters[key]);
              return (
                <label
                  key={key}
                  onClick={() => toggleFilter(key)}
                  className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer select-none transition-all ${
                    checked
                      ? 'bg-teal-50 border-teal-300 text-teal-950 font-bold shadow-2xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-teal-600 shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <span className="truncate text-[11px]">{label}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Body: Map or List */}
      <div className="relative w-full h-full flex-1">
        {viewMode === 'list' ? (
          /* List View fallback for mobile / accessibility */
          <div className="p-3 space-y-2.5 overflow-y-auto max-h-[calc(100vh-220px)]">
            <div className="text-xs font-bold text-slate-500 flex items-center justify-between px-1">
              <span>Erişilebilir Mekânlar ({filteredData.length})</span>
            </div>

            {filteredData.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center text-xs text-slate-400 border border-slate-200">
                Seçilen filtrelere uygun mekân bulunamadı.
              </div>
            ) : (
              filteredData.map((record, index) => {
                const count = getTrueCount(record);
                const badge = getBadgeInfo(count);
                return (
                  <div
                    key={index}
                    onClick={() => setSelectedRecord(record)}
                    className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-2xs flex flex-col gap-2 hover:border-teal-300 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-xs text-slate-800">{record.MekanAdi}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{record.Konum}</p>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-black rounded-full text-white shrink-0 ${badge.bg}`}>
                        {count}/8 Kriter
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 mt-1">
                      {CRITERIA_CONFIG.map(({ key, label }) => {
                        const isTrue = Boolean(record[key]);
                        if (!isTrue) return null;
                        return (
                          <span
                            key={key}
                            className="bg-teal-50 text-teal-800 border border-teal-100 text-[10px] px-2 py-0.5 rounded-md font-medium"
                          >
                            ✓ {label}
                          </span>
                        );
                      })}
                    </div>

                    <button
                      onClick={(e) => handleOpenDirections(record, e)}
                      className="mt-1 w-full bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs py-2 rounded-xl transition-colors flex items-center justify-center gap-1"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Yol Tarifi Al
                    </button>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* Map View */
          <div className="relative w-full h-full">
            {isValidGoogleKey && !mapAuthError ? (
              <APIProvider apiKey={cleanKey}>
                <Map
                  defaultCenter={ESKISEHIR_CENTER}
                  defaultZoom={13.5}
                  mapId="DEMO_MAP_ID"
                  gestureHandling="greedy"
                  disableDefaultUI={false}
                  className="w-full h-full"
                  style={{ width: '100%', height: '100%' }}
                >
                  {filteredData.map((record, index) => {
                    if (!record.lat || !record.lng) return null;
                    const count = getTrueCount(record);
                    const badge = getBadgeInfo(count);

                    return (
                      <AdvancedMarker
                        key={index}
                        position={{ lat: record.lat, lng: record.lng }}
                        onClick={() => setSelectedRecord(record)}
                      >
                        <Pin
                          background={badge.pinBg}
                          borderColor="#FFFFFF"
                          glyphColor="#FFFFFF"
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
                      <div className="p-1 max-w-xs text-slate-900 font-sans">
                        <div className="border-b pb-1.5 mb-2">
                          <h3 className="font-bold text-xs text-slate-900">{selectedRecord.MekanAdi}</h3>
                          <p className="text-[10px] text-slate-500 mt-0.5">{selectedRecord.Konum}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-1 text-[10px] mb-2">
                          {CRITERIA_CONFIG.map(({ key, label }) => {
                            const isTrue = Boolean(selectedRecord[key]);
                            return (
                              <div
                                key={key}
                                className={`p-1 rounded-md border ${
                                  isTrue ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-100 text-rose-800'
                                }`}
                              >
                                {isTrue ? '✓' : '✕'} {label}
                              </div>
                            );
                          })}
                        </div>

                        <button
                          onClick={(e) => handleOpenDirections(selectedRecord, e)}
                          className="w-full bg-teal-700 text-white font-bold text-[11px] py-1.5 rounded-lg flex items-center justify-center gap-1"
                        >
                          <Navigation className="w-3 h-3" /> Yol Tarifi
                        </button>
                      </div>
                    </InfoWindow>
                  )}
                </Map>
              </APIProvider>
            ) : (
              /* Custom Interactive Map Canvas (Fallback when no Google Key) */
              <div className="relative w-full h-full bg-[#E2E8F0] overflow-hidden select-none">
                {/* SVG Map Stream Lines */}
                <svg className="absolute inset-0 w-full h-full opacity-35 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M -50 180 C 120 160, 220 280, 380 220 C 500 180, 600 320, 800 290" fill="none" stroke="#009688" strokeWidth="24" />
                  <path d="M 0 280 L 800 120" stroke="#FFFFFF" strokeWidth="16" />
                  <path d="M 180 0 L 280 600" stroke="#FFFFFF" strokeWidth="14" />
                </svg>

                {/* Map Markers on Canvas */}
                {filteredData.map((record, index) => {
                  if (!record.lat || !record.lng) return null;
                  const leftPercent = Math.min(88, Math.max(10, ((record.lng - 30.46) / 0.08) * 100));
                  const topPercent = Math.min(85, Math.max(12, (1 - (record.lat - 39.74) / 0.05) * 100));
                  const count = getTrueCount(record);
                  const badge = getBadgeInfo(count);
                  const isSelected = selectedRecord?.MekanAdi === record.MekanAdi;

                  return (
                    <div
                      key={index}
                      onClick={() => setSelectedRecord(record)}
                      style={{ left: `${leftPercent}%`, top: `${topPercent}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer z-10 transition-transform hover:scale-110 active:scale-95"
                    >
                      <div className="relative flex flex-col items-center">
                        <div
                          className={`px-2 py-1 rounded-xl text-[11px] font-black text-white shadow-md flex items-center gap-1 ${
                            badge.bg
                          } ${isSelected ? 'ring-4 ring-teal-400 scale-110 z-20' : ''}`}
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{count}/8</span>
                        </div>
                        <div className={`w-2 h-2 rotate-45 -mt-1 ${badge.bg}`} />
                      </div>
                    </div>
                  );
                })}

                {/* Info Card Overlay when Venue Clicked */}
                {selectedRecord && (
                  <div className="absolute bottom-4 left-4 right-4 max-w-sm mx-auto bg-white rounded-2xl p-4 shadow-xl border border-slate-200 z-30 animate-in fade-in slide-in-from-bottom-2 duration-150">
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                      <div>
                        <h3 className="font-bold text-xs text-slate-900">{selectedRecord.MekanAdi}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">{selectedRecord.Konum}</p>
                      </div>
                      <button
                        onClick={() => setSelectedRecord(null)}
                        className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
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
                            className={`flex items-center gap-1.5 p-1.5 rounded-lg border text-[10px] font-medium ${
                              isTrue ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-100 text-rose-800'
                            }`}
                          >
                            <span>{isTrue ? '✓' : '✕'}</span>
                            <span className="truncate">{label}</span>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      onClick={(e) => handleOpenDirections(selectedRecord, e)}
                      className="w-full bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs py-2 rounded-xl transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Yol Tarifi Al
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const GoogleAccessibilityMap: React.FC = () => {
  return (
    <GlobalMapErrorBoundary>
      <GoogleAccessibilityMapInner />
    </GlobalMapErrorBoundary>
  );
};
