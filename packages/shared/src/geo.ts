/**
 * Geospatial utilities & Mumbai localities definitions for Bookwise
 */

import { CITY_CONFIG, CityArea } from './config/city';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export type Locality = CityArea;

export const MUMBAI_AREAS: Locality[] = CITY_CONFIG.areas;
export const DEFAULT_MUMBAI_CENTER: GeoPoint = CITY_CONFIG.center;

/**
 * Calculates great-circle distance between two coordinates in kilometers using Haversine formula
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's mean radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}
