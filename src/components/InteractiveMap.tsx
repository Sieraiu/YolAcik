import React, { useState } from 'react';
import { Venue } from '../types';
import { GoogleAccessibilityMap } from './GoogleAccessibilityMap';

interface InteractiveMapProps {
  venues: Venue[];
  selectedVenue: Venue | null;
  onSelectVenue: (venue: Venue | null) => void;
  onDetailClick: (venue: Venue) => void;
  onFilterClick: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  venues,
  selectedVenue,
  onSelectVenue,
  onDetailClick,
  onFilterClick,
  searchQuery,
  onSearchChange,
}) => {
  return (
    <GoogleAccessibilityMap 
      venues={venues}
      selectedVenue={selectedVenue}
      onSelectVenue={onSelectVenue}
      onDetailClick={onDetailClick}
    />
  );
};
