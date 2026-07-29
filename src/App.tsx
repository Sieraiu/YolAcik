import React, { useState } from 'react';
import { 
  Screen, 
  Venue, 
  Review, 
  CommunityPost, 
  FilterOptions, 
  AccessibilityPreferences,
  AppSimulatedState 
} from './types';
import { 
  MOCK_VENUES, 
  MOCK_REVIEWS, 
  MOCK_COMMUNITY_POSTS, 
  INITIAL_PREFERENCES 
} from './data/mockData';

// Reusable Components
import { BottomNavigation, PageStateBar } from './components/NavigationAndStateComponents';
import { InteractiveMap } from './components/InteractiveMap';
import { 
  EmptyState, 
  LoadingState, 
  ErrorState, 
  NoInternetState 
} from './components/NavigationAndStateComponents';

// Views
import { HomeView } from './views/HomeView';
import { ExploreView } from './views/ExploreView';
import { VenueDetailView } from './views/VenueDetailView';
import { AddVenueWizard } from './views/AddVenueWizard';
import { FiltersBottomSheet } from './views/FiltersBottomSheet';
import { CommunityView } from './views/CommunityView';
import { ChatView } from './views/ChatView';
import { ProfileView } from './views/ProfileView';
import { GoogleFormsView } from './views/GoogleFormsView';
import { AccessibilityPreferencesView } from './views/AccessibilityPreferencesView';
import { 
  SplashView, 
  OnboardingView, 
  LoginView, 
  RegisterView, 
  SettingsView, 
  NotificationsView 
} from './views/AuthAndInfoViews';

export default function App() {
  // Navigation State
  const [currentScreen, setCurrentScreen] = useState<Screen>('onboarding');
  const [selectedVenue, setSelectedVenue] = useState<Venue | null>(null);
  const [mapSelectedVenue, setMapSelectedVenue] = useState<Venue | null>(null);

  // App Data State
  const [venues, setVenues] = useState<Venue[]>(MOCK_VENUES);
  const [reviews, setReviews] = useState<Review[]>(MOCK_REVIEWS);
  const [posts, setPosts] = useState<CommunityPost[]>(MOCK_COMMUNITY_POSTS);
  const [preferences, setPreferences] = useState<AccessibilityPreferences>(INITIAL_PREFERENCES);

  // Filters State
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<FilterOptions>({
    searchQuery: '',
    category: 'all',
    accessibilityFilter: 'all',
    minScore: 0,
    maxDistanceKm: 10,
    onlyVerified: false,
    onlyFavorites: false,
    sortBy: 'distance',
    viewMode: 'grid',
  });

  // Test Page State Simulation
  const [simulatedState, setSimulatedState] = useState<AppSimulatedState>('normal');

  // Favorite Handler
  const handleToggleFavorite = (venueId: string) => {
    setVenues((prev) =>
      prev.map((v) => (v.id === venueId ? { ...v, isFavorite: !v.isFavorite } : v))
    );
  };

  // Add Review Handler
  const handleAddReview = (newReview: Partial<Review>) => {
    const rev: Review = {
      id: `rev-${Date.now()}`,
      venueId: newReview.venueId || 'venue-1',
      userName: newReview.userName || 'Kullanıcı',
      userAvatar: newReview.userAvatar || '',
      userBadge: newReview.userBadge || 'Doğrulayıcı',
      rating: newReview.rating || 5,
      accessibilityRating: newReview.accessibilityRating || 5,
      date: 'Bugün',
      content: newReview.content || '',
      helpfulCount: 0,
    };
    setReviews([rev, ...reviews]);
  };

  // Add Venue Handler
  const handleAddVenue = (newVenue: Partial<Venue>) => {
    const venueName = newVenue.name || 'Yeni Mekân';
    const venueAddr = newVenue.address || 'Eskişehir';
    const encodedQuery = encodeURIComponent(`${venueName} ${venueAddr}`);

    const created: Venue = {
      id: `venue-${Date.now()}`,
      name: venueName,
      category: newVenue.category || 'kafe',
      categoryLabel: newVenue.categoryLabel || 'Kafe',
      address: venueAddr,
      district: newVenue.district || 'Tepebaşı',
      city: 'Eskişehir',
      distanceKm: 0.5,
      rating: 5.0,
      reviewCount: 1,
      accessibilityScore: newVenue.accessibilityScore || 85,
      accessibilityLevel: (newVenue.accessibilityScore || 85) >= 80 ? 'high' : 'medium',
      isVerified: true,
      verifiedBy: 'Google Maps & Kullanıcı Doğrulaması',
      verifiedDate: 'Bugün',
      isFavorite: true,
      coverImage: newVenue.coverImage || 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80',
      images: newVenue.images && newVenue.images.length > 0 ? newVenue.images : [newVenue.coverImage || 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80'],
      phone: newVenue.phone || '0222 000 00 00',
      openingHours: '09:00 - 22:00',
      coordinates: newVenue.coordinates || { lat: 39.778, lng: 30.512 },
      googleMapsUrl: newVenue.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`,
      isGoogleMapsMatched: true,
      features: newVenue.features || {
        kaldirim: 'mevcut',
        rampa: 'mevcut',
        kapilar: 'mevcut',
        koridorlar: 'mevcut',
        merdiven: 'mevcut',
        asansor: 'bilgi_yok',
        tek_kat: 'mevcut',
        engelli_tuvaleti: 'mevcut',
        bilgilendirme: 'bilgi_yok',
      },
      description: newVenue.description || 'Google Maps eşleşmeli yeni erişilebilir mekân.',
      tags: ['Google Maps Eşleşti', 'Kullanıcı Katkısı']
    };

    setVenues([created, ...venues]);
  };

  // Add Post Handler
  const handleAddPost = (newPost: Partial<CommunityPost>) => {
    const post: CommunityPost = {
      id: `post-${Date.now()}`,
      userId: 'u-me',
      userName: newPost.userName || 'Kullanıcı',
      userAvatar: newPost.userAvatar || '',
      userLevel: newPost.userLevel || 'Aktif Üye',
      date: 'Şimdi',
      content: newPost.content || '',
      likesCount: 1,
      commentsCount: 0,
      isLiked: true,
      locationName: newPost.locationName,
      locationSharingEnabled: newPost.locationSharingEnabled,
    };
    setPosts([post, ...posts]);
  };

  // Open Venue Detail
  const handleOpenDetail = (venue: Venue) => {
    setSelectedVenue(venue);
    setCurrentScreen('venue_detail');
  };

  // Open Venue Detail by ID
  const handleOpenDetailById = (venueId: string) => {
    const found = venues.find((v) => v.id === venueId);
    if (found) {
      handleOpenDetail(found);
    }
  };

  const favoriteVenues = venues.filter((v) => v.isFavorite);

  // Render Full Content or Test States
  const renderCurrentView = () => {
    // 1. Check Simulated Test States
    if (simulatedState === 'loading') {
      return <LoadingState message="Engelsiz Mekân verileri yükleniyor..." />;
    }
    if (simulatedState === 'empty') {
      return <EmptyState onAction={() => setSimulatedState('normal')} />;
    }
    if (simulatedState === 'error') {
      return <ErrorState onRetry={() => setSimulatedState('normal')} />;
    }
    if (simulatedState === 'no_internet') {
      return <NoInternetState onRetry={() => setSimulatedState('normal')} />;
    }

    // 2. Main Screen Router
    switch (currentScreen) {
      case 'splash':
        return <SplashView onStart={() => setCurrentScreen('onboarding')} />;

      case 'onboarding':
        return (
          <OnboardingView
            onComplete={() => setCurrentScreen('login')}
            onGuestAccess={() => setCurrentScreen('home')}
          />
        );

      case 'login':
        return (
          <LoginView
            onLoginSuccess={() => setCurrentScreen('home')}
            onGoRegister={() => setCurrentScreen('register')}
            onGoForgot={() => alert('Şifre sıfırlama e-postası gönderildi.')}
            onGuestContinue={() => setCurrentScreen('home')}
          />
        );

      case 'register':
        return (
          <RegisterView
            onRegisterSuccess={() => setCurrentScreen('home')}
            onGoLogin={() => setCurrentScreen('login')}
          />
        );

      case 'home':
        return (
          <HomeView
            venues={venues}
            onSelectVenue={handleOpenDetail}
            onToggleFavorite={handleToggleFavorite}
            onOpenFilterSheet={() => setIsFilterSheetOpen(true)}
            onNavigateTab={(tab) => setCurrentScreen(tab as Screen)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            preferences={preferences}
            onOpenPreferences={() => setCurrentScreen('accessibility_preferences')}
            onOpenNotifications={() => setCurrentScreen('notifications')}
            onOpenProfile={() => setCurrentScreen('profile')}
          />
        );

      case 'search':
      case 'explore':
        return (
          <ExploreView
            venues={venues}
            onSelectVenue={handleOpenDetail}
            onToggleFavorite={handleToggleFavorite}
            onOpenFilterSheet={() => setIsFilterSheetOpen(true)}
            onOpenMapView={() => setCurrentScreen('map')}
            filters={filters}
            onUpdateFilters={setFilters}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
        );

      case 'map':
        return (
          <div className="pb-20 max-w-md mx-auto">
            <InteractiveMap
              venues={venues}
              selectedVenue={mapSelectedVenue}
              onSelectVenue={setMapSelectedVenue}
              onDetailClick={handleOpenDetail}
              onFilterClick={() => setIsFilterSheetOpen(true)}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />
          </div>
        );

      case 'venue_detail':
        return selectedVenue ? (
          <VenueDetailView
            venue={selectedVenue}
            allVenues={venues}
            reviews={reviews.filter((r) => r.venueId === selectedVenue.id)}
            onBack={() => setCurrentScreen('home')}
            onSelectVenue={handleOpenDetail}
            onToggleFavorite={handleToggleFavorite}
            onAddReview={handleAddReview}
          />
        ) : (
          <HomeView
            venues={venues}
            onSelectVenue={handleOpenDetail}
            onToggleFavorite={handleToggleFavorite}
            onOpenFilterSheet={() => setIsFilterSheetOpen(true)}
            onNavigateTab={(tab) => setCurrentScreen(tab as Screen)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            preferences={preferences}
            onOpenPreferences={() => setCurrentScreen('accessibility_preferences')}
            onOpenNotifications={() => setCurrentScreen('notifications')}
            onOpenProfile={() => setCurrentScreen('profile')}
          />
        );

      case 'add_venue':
        return (
          <AddVenueWizard
            onBack={() => setCurrentScreen('home')}
            onSubmitVenue={handleAddVenue}
          />
        );

      case 'community':
        return (
          <CommunityView
            posts={posts}
            onSelectVenueById={handleOpenDetailById}
            onOpenChat={() => setCurrentScreen('chat_list')}
            onOpenFriendMap={() => setCurrentScreen('map')}
            onAddPost={handleAddPost}
          />
        );

      case 'chat_list':
      case 'chat_detail':
        return <ChatView onBack={() => setCurrentScreen('community')} />;

      case 'profile':
        return (
          <ProfileView
            venues={venues}
            favoriteVenues={favoriteVenues}
            myReviews={reviews}
            preferences={preferences}
            onOpenPreferences={() => setCurrentScreen('accessibility_preferences')}
            onOpenSettings={() => setCurrentScreen('settings')}
            onOpenNotifications={() => setCurrentScreen('notifications')}
            onOpenGoogleForms={() => setCurrentScreen('google_forms')}
            onSelectVenue={handleOpenDetail}
            onLogout={() => setCurrentScreen('login')}
            onOpenOnboarding={() => setCurrentScreen('onboarding')}
          />
        );

      case 'accessibility_preferences':
        return (
          <AccessibilityPreferencesView
            preferences={preferences}
            onSavePreferences={setPreferences}
            onBack={() => setCurrentScreen('profile')}
          />
        );

      case 'settings':
        return <SettingsView onBack={() => setCurrentScreen('profile')} onOpenGoogleForms={() => setCurrentScreen('google_forms')} />;

      case 'notifications':
        return <NotificationsView onBack={() => setCurrentScreen('home')} />;

      case 'google_forms':
        return <GoogleFormsView onBack={() => setCurrentScreen('profile')} />;

      default:
        return (
          <HomeView
            venues={venues}
            onSelectVenue={handleOpenDetail}
            onToggleFavorite={handleToggleFavorite}
            onOpenFilterSheet={() => setIsFilterSheetOpen(true)}
            onNavigateTab={(tab) => setCurrentScreen(tab as Screen)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            preferences={preferences}
            onOpenPreferences={() => setCurrentScreen('accessibility_preferences')}
            onOpenNotifications={() => setCurrentScreen('notifications')}
            onOpenProfile={() => setCurrentScreen('profile')}
          />
        );
    }
  };

  const showBottomNav = ['home', 'explore', 'search', 'map', 'community', 'profile'].includes(currentScreen);

  return (
    <div className="min-h-screen bg-slate-900 font-sans text-slate-900 flex flex-col items-center justify-start antialiased w-full overflow-x-hidden">
      {/* Main Mobile Frame Container */}
      <div className="w-full max-w-md bg-[#FAFAFA] min-h-screen relative shadow-2xl flex flex-col overflow-x-hidden sm:border-x sm:border-slate-800">
        {renderCurrentView()}

        {/* Global Bottom Navigation Bar */}
        {showBottomNav && simulatedState === 'normal' && (
          <BottomNavigation
            currentScreen={currentScreen}
            onNavigate={(sc) => setCurrentScreen(sc)}
            onAddVenueClick={() => setCurrentScreen('add_venue')}
          />
        )}

        {/* Global Filters Bottom Sheet Drawer Modal */}
        <FiltersBottomSheet
          isOpen={isFilterSheetOpen}
          onClose={() => setIsFilterSheetOpen(false)}
          filters={filters}
          onApplyFilters={setFilters}
          onResetFilters={() =>
            setFilters({
              searchQuery: '',
              category: 'all',
              accessibilityFilter: 'all',
              minScore: 0,
              maxDistanceKm: 10,
              onlyVerified: false,
              onlyFavorites: false,
              sortBy: 'distance',
              viewMode: 'grid',
            })
          }
        />
      </div>
    </div>
  );
}
