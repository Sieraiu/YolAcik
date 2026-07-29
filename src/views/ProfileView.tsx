import React, { useState } from 'react';
import { 
  User, 
  MapPin, 
  Heart, 
  MessageSquare, 
  Building2, 
  Settings, 
  Bell, 
  Sliders, 
  LogOut, 
  ShieldCheck, 
  Award, 
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { Venue, Review, AccessibilityPreferences } from '../types';
import { ProfileStatCard } from '../components/UIElements';
import { CompactVenueCard } from '../components/VenueCards';
import { ReviewCard } from '../components/NavigationAndStateComponents';

interface ProfileViewProps {
  venues: Venue[];
  favoriteVenues: Venue[];
  myReviews: Review[];
  preferences: AccessibilityPreferences;
  onOpenPreferences: () => void;
  onOpenSettings: () => void;
  onOpenNotifications: () => void;
  onOpenGoogleForms?: () => void;
  onSelectVenue: (v: Venue) => void;
  onLogout: () => void;
  onOpenOnboarding?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  venues,
  favoriteVenues,
  myReviews,
  preferences,
  onOpenPreferences,
  onOpenSettings,
  onOpenNotifications,
  onOpenGoogleForms,
  onSelectVenue,
  onLogout,
  onOpenOnboarding,
}) => {
  const [activeTab, setActiveTab] = useState<'favorites' | 'reviews' | 'my_venues'>('favorites');

  const mySubmittedVenues = venues.slice(0, 2);

  return (
    <div className="bg-[#FAFAFA] min-h-screen pb-24 w-full max-w-md mx-auto space-y-4 overflow-x-hidden">
      {/* Top Banner & Avatar Header */}
      <div className="bg-white border-b border-gray-100 p-5 shadow-xs flex flex-col items-center text-center relative">
        <div className="absolute top-4 right-4 flex items-center gap-1">
          <button
            onClick={onOpenNotifications}
            className="p-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 cursor-pointer"
            aria-label="Bildirimler"
          >
            <Bell className="w-5 h-5" />
          </button>
          <button
            onClick={onOpenSettings}
            className="p-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 cursor-pointer"
            aria-label="Ayarlar"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>

        {/* User Image */}
        <div className="relative mt-2">
          <img
            src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80"
            alt="Profil"
            className="w-20 h-20 rounded-full object-cover ring-4 ring-[#0F172A]/20 shadow-soft"
          />
          <span className="absolute bottom-0 right-0 p-1 bg-[#0F172A] text-white rounded-full">
            <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
          </span>
        </div>

        <h2 className="text-xl font-black text-gray-900 mt-3">İkra Uğurlu</h2>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 text-[#0F172A] rounded-full text-xs font-black mt-1 border border-slate-200">
          <Award className="w-3.5 h-3.5 text-[#0D9488]" />
          <span>Erişilebilirlik Elçisi • Seviye 4</span>
        </div>

        <p className="text-xs text-gray-500 mt-2 max-w-xs">
          Eskişehir sokaklarında tekerlekli sandalye dostu mekânları keşfedip toplulukla paylaşıyor.
        </p>
      </div>

      {/* Katkıların (Stats Gradient Card matching Theme) */}
      <div className="px-4">
        <div className="bg-gradient-to-br from-[#0F172A] via-[#0F766E] to-[#059669] p-5 rounded-[18px] text-white shadow-soft">
          <h3 className="font-extrabold text-base">Katkıların</h3>
          <p className="text-xs text-teal-100 opacity-90 mt-1">
            Senin sayende 12 kişi yeni engelsiz yerler keşfetti!
          </p>
          <div className="flex justify-between items-end mt-4">
            <span className="text-3xl font-black">1,450</span>
            <span className="text-xs bg-white/20 backdrop-blur-md px-3 py-1 rounded-xl font-bold">
              Topluluk Puanı
            </span>
          </div>
        </div>
      </div>

      {/* Contribution Stats Grid */}
      <div className="px-4 grid grid-cols-3 gap-2">
        <ProfileStatCard
          icon={<Building2 className="w-5 h-5" />}
          value={14}
          label="Mekân Ekledi"
          color="bg-slate-100 text-[#0F172A]"
        />
        <ProfileStatCard
          icon={<MessageSquare className="w-5 h-5" />}
          value={28}
          label="Yorum Yazdı"
          color="bg-teal-50 text-[#0D9488]"
        />
        <ProfileStatCard
          icon={<Sparkles className="w-5 h-5" />}
          value={1450}
          label="Topluluk Puanı"
          color="bg-emerald-50 text-emerald-700"
        />
      </div>

      {/* Accessibility Preferences Quick Card */}
      <div className="px-4 space-y-2">
        <div
          onClick={onOpenPreferences}
          className="p-4 bg-gradient-to-r from-[#0F172A] via-[#0F766E] to-[#059669] text-white rounded-[22px] shadow-soft flex items-center justify-between cursor-pointer hover:opacity-95 transition-opacity"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-2xl text-[#0D9488]">
              <Sliders className="w-6 h-6 text-teal-200" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-white">Erişilebilirlik Tercihlerim</h3>
              <p className="text-[11px] text-teal-100 mt-0.5">
                {preferences.rampaRequired && 'Rampa • '}
                {preferences.engelliTuvaletiRequired && 'Engelli Tuvaleti • '}
                {preferences.asansorRequired && 'Asansör '}
                zorunlu filtrenizde.
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-teal-200" />
        </div>

        {onOpenGoogleForms && (
          <div
            onClick={onOpenGoogleForms}
            className="p-3.5 bg-white border border-teal-200 hover:border-teal-400 text-slate-800 rounded-[20px] shadow-xs flex items-center justify-between cursor-pointer transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-teal-50 text-teal-700 rounded-xl border border-teal-100">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-xs text-slate-900">Google Formlar Yöneticisi</h3>
                <p className="text-[10px] text-slate-500">Erişilebilirlik anketleri ve bildirim formları oluşturun</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </div>
        )}
      </div>

      {/* Sub-Tabs: Favorites / Reviews / My Venues */}
      <div className="px-4">
        <div className="flex border-b border-gray-200 bg-white rounded-t-2xl">
          <button
            onClick={() => setActiveTab('favorites')}
            className={`flex-1 py-3 text-xs font-bold text-center border-b-2 transition-colors cursor-pointer ${
              activeTab === 'favorites'
                ? 'border-[#009688] text-[#009688]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Favorilerim ({favoriteVenues.length})
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            className={`flex-1 py-3 text-xs font-bold text-center border-b-2 transition-colors cursor-pointer ${
              activeTab === 'reviews'
                ? 'border-[#009688] text-[#009688]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Yorumlarım ({myReviews.length})
          </button>
          <button
            onClick={() => setActiveTab('my_venues')}
            className={`flex-1 py-3 text-xs font-bold text-center border-b-2 transition-colors cursor-pointer ${
              activeTab === 'my_venues'
                ? 'border-[#009688] text-[#009688]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Eklediklerim ({mySubmittedVenues.length})
          </button>
        </div>

        <div className="p-4 bg-white rounded-b-2xl border-x border-b border-gray-200 space-y-3">
          {activeTab === 'favorites' && (
            <div className="space-y-2">
              {favoriteVenues.length > 0 ? (
                favoriteVenues.map((v) => (
                  <CompactVenueCard key={v.id} venue={v} onClick={() => onSelectVenue(v)} />
                ))
              ) : (
                <p className="text-xs text-gray-400 text-center py-4">Henüz favori mekan eklemediniz.</p>
              )}
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-3">
              {myReviews.map((rev) => (
                <ReviewCard key={rev.id} review={rev} />
              ))}
            </div>
          )}

          {activeTab === 'my_venues' && (
            <div className="space-y-2">
              {mySubmittedVenues.map((v) => (
                <CompactVenueCard key={v.id} venue={v} onClick={() => onSelectVenue(v)} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Onboarding & Logout Actions */}
      <div className="px-4 pt-2 space-y-2">
        {onOpenOnboarding && (
          <button
            onClick={onOpenOnboarding}
            className="w-full py-3 bg-teal-50 hover:bg-teal-100 text-[#009688] rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 border border-teal-100 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#009688]" />
            <span>Uygulama Tanıtım Turunu İzle (Onboarding)</span>
          </button>
        )}

        <button
          onClick={onLogout}
          className="w-full py-3 bg-rose-50 text-[#D32F2F] hover:bg-rose-100 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 border border-rose-100 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Giriş Sayfasına Dön / Çıkış Yap</span>
        </button>
      </div>
    </div>
  );
};
