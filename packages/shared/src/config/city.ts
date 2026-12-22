/**
 * Single source of truth for city configuration in Bookwise.
 * To migrate or support another city, change or extend this configuration.
 */

export interface CityArea {
  name: string;
  slug: string;
  lat: number;
  lng: number;
  pin: string;
  zone: string;
}

export interface CityConfig {
  name: string;
  state: string;
  stateCode: string;
  gstStateCode: string; // 27 for Maharashtra
  center: {
    lat: number;
    lng: number;
  };
  defaultZoom: number;
  timezone: string;
  currency: string;
  currencySymbol: string;
  languages: string[];
  supportAddress: string;
  supportPhone: string;
  supportEmail: string;
  areas: CityArea[];
}

export const CITY_CONFIG: CityConfig = {
  name: 'Mumbai',
  state: 'Maharashtra',
  stateCode: 'MH',
  gstStateCode: '27',
  center: {
    lat: 19.0760,
    lng: 72.8777,
  },
  defaultZoom: 11,
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  currencySymbol: '₹',
  languages: ['English', 'Hindi', 'Marathi'],
  supportAddress: 'BKC, Bandra East, Mumbai, Maharashtra 400051',
  supportPhone: '+91 22 4000 5678',
  supportEmail: 'support@bookwise.in',
  areas: [
    { name: 'Andheri', slug: 'andheri', lat: 19.1136, lng: 72.8697, pin: '400053', zone: 'Western Suburbs' },
    { name: 'Bandra', slug: 'bandra', lat: 19.0596, lng: 72.8295, pin: '400050', zone: 'Western Suburbs' },
    { name: 'Juhu', slug: 'juhu', lat: 19.1075, lng: 72.8263, pin: '400049', zone: 'Western Suburbs' },
    { name: 'Powai', slug: 'powai', lat: 19.1176, lng: 72.9060, pin: '400076', zone: 'Eastern Suburbs' },
    { name: 'Goregaon', slug: 'goregaon', lat: 19.1663, lng: 72.8526, pin: '400063', zone: 'Western Suburbs' },
    { name: 'Malad', slug: 'malad', lat: 19.1874, lng: 72.8484, pin: '400064', zone: 'Western Suburbs' },
    { name: 'Kandivali', slug: 'kandivali', lat: 19.2045, lng: 72.8522, pin: '400067', zone: 'Western Suburbs' },
    { name: 'Borivali', slug: 'borivali', lat: 19.2307, lng: 72.8567, pin: '400091', zone: 'Western Suburbs' },
    { name: 'Dadar', slug: 'dadar', lat: 19.0178, lng: 72.8478, pin: '400014', zone: 'South Central Mumbai' },
    { name: 'Worli', slug: 'worli', lat: 19.0166, lng: 72.8166, pin: '400018', zone: 'South Mumbai' },
    { name: 'Lower Parel', slug: 'lower-parel', lat: 18.9953, lng: 72.8301, pin: '400013', zone: 'South Central Mumbai' },
    { name: 'Colaba', slug: 'colaba', lat: 18.9067, lng: 72.8147, pin: '400005', zone: 'South Mumbai' },
    { name: 'Chembur', slug: 'chembur', lat: 19.0522, lng: 72.8994, pin: '400071', zone: 'Eastern Suburbs' },
    { name: 'Ghatkopar', slug: 'ghatkopar', lat: 19.0860, lng: 72.9090, pin: '400077', zone: 'Eastern Suburbs' },
    { name: 'Mulund', slug: 'mulund', lat: 19.1726, lng: 72.9565, pin: '400080', zone: 'Central Suburbs' },
    { name: 'Thane', slug: 'thane', lat: 19.2183, lng: 72.9781, pin: '400601', zone: 'Thane City' },
    { name: 'Vashi', slug: 'vashi', lat: 19.0771, lng: 72.9986, pin: '400703', zone: 'Navi Mumbai' },
    { name: 'Nerul', slug: 'nerul', lat: 19.0330, lng: 73.0297, pin: '400706', zone: 'Navi Mumbai' },
  ],
};

