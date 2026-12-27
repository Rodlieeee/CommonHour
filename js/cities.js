/**
 * cities.js — a starter list of cities mapped to IANA time-zone identifiers.
 * Users can also type any IANA zone (e.g. "America/Bogota") directly; the app
 * accepts every zone the browser supports.
 */
(function (root) {
  'use strict';

  const CITIES = [
    { name: 'Manila', country: 'Philippines', timeZone: 'Asia/Manila' },
    { name: 'Cebu', country: 'Philippines', timeZone: 'Asia/Manila' },
    { name: 'Singapore', country: 'Singapore', timeZone: 'Asia/Singapore' },
    { name: 'Kuala Lumpur', country: 'Malaysia', timeZone: 'Asia/Kuala_Lumpur' },
    { name: 'Jakarta', country: 'Indonesia', timeZone: 'Asia/Jakarta' },
    { name: 'Bangkok', country: 'Thailand', timeZone: 'Asia/Bangkok' },
    { name: 'Ho Chi Minh City', country: 'Vietnam', timeZone: 'Asia/Ho_Chi_Minh' },
    { name: 'Hong Kong', country: 'China', timeZone: 'Asia/Hong_Kong' },
    { name: 'Shanghai', country: 'China', timeZone: 'Asia/Shanghai' },
    { name: 'Taipei', country: 'Taiwan', timeZone: 'Asia/Taipei' },
    { name: 'Seoul', country: 'South Korea', timeZone: 'Asia/Seoul' },
    { name: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo' },
    { name: 'Sydney', country: 'Australia', timeZone: 'Australia/Sydney' },
    { name: 'Melbourne', country: 'Australia', timeZone: 'Australia/Melbourne' },
    { name: 'Brisbane', country: 'Australia', timeZone: 'Australia/Brisbane' },
    { name: 'Perth', country: 'Australia', timeZone: 'Australia/Perth' },
    { name: 'Auckland', country: 'New Zealand', timeZone: 'Pacific/Auckland' },
    { name: 'Mumbai', country: 'India', timeZone: 'Asia/Kolkata' },
    { name: 'Bengaluru', country: 'India', timeZone: 'Asia/Kolkata' },
    { name: 'Kathmandu', country: 'Nepal', timeZone: 'Asia/Kathmandu' },
    { name: 'Karachi', country: 'Pakistan', timeZone: 'Asia/Karachi' },
    { name: 'Dubai', country: 'United Arab Emirates', timeZone: 'Asia/Dubai' },
    { name: 'Riyadh', country: 'Saudi Arabia', timeZone: 'Asia/Riyadh' },
    { name: 'Tel Aviv', country: 'Israel', timeZone: 'Asia/Jerusalem' },
    { name: 'Istanbul', country: 'Türkiye', timeZone: 'Europe/Istanbul' },
    { name: 'Cairo', country: 'Egypt', timeZone: 'Africa/Cairo' },
    { name: 'Nairobi', country: 'Kenya', timeZone: 'Africa/Nairobi' },
    { name: 'Lagos', country: 'Nigeria', timeZone: 'Africa/Lagos' },
    { name: 'Johannesburg', country: 'South Africa', timeZone: 'Africa/Johannesburg' },
    { name: 'Moscow', country: 'Russia', timeZone: 'Europe/Moscow' },
    { name: 'Athens', country: 'Greece', timeZone: 'Europe/Athens' },
    { name: 'Warsaw', country: 'Poland', timeZone: 'Europe/Warsaw' },
    { name: 'Berlin', country: 'Germany', timeZone: 'Europe/Berlin' },
    { name: 'Amsterdam', country: 'Netherlands', timeZone: 'Europe/Amsterdam' },
    { name: 'Paris', country: 'France', timeZone: 'Europe/Paris' },
    { name: 'Madrid', country: 'Spain', timeZone: 'Europe/Madrid' },
    { name: 'Rome', country: 'Italy', timeZone: 'Europe/Rome' },
    { name: 'London', country: 'United Kingdom', timeZone: 'Europe/London' },
    { name: 'Dublin', country: 'Ireland', timeZone: 'Europe/Dublin' },
    { name: 'Lisbon', country: 'Portugal', timeZone: 'Europe/Lisbon' },
    { name: 'Reykjavik', country: 'Iceland', timeZone: 'Atlantic/Reykjavik' },
    { name: 'São Paulo', country: 'Brazil', timeZone: 'America/Sao_Paulo' },
    { name: 'Buenos Aires', country: 'Argentina', timeZone: 'America/Argentina/Buenos_Aires' },
    { name: 'Bogotá', country: 'Colombia', timeZone: 'America/Bogota' },
    { name: 'Mexico City', country: 'Mexico', timeZone: 'America/Mexico_City' },
    { name: 'New York', country: 'United States', timeZone: 'America/New_York' },
    { name: 'Toronto', country: 'Canada', timeZone: 'America/Toronto' },
    { name: 'Chicago', country: 'United States', timeZone: 'America/Chicago' },
    { name: 'Denver', country: 'United States', timeZone: 'America/Denver' },
    { name: 'Phoenix', country: 'United States', timeZone: 'America/Phoenix' },
    { name: 'Los Angeles', country: 'United States', timeZone: 'America/Los_Angeles' },
    { name: 'San Francisco', country: 'United States', timeZone: 'America/Los_Angeles' },
    { name: 'Vancouver', country: 'Canada', timeZone: 'America/Vancouver' },
    { name: 'Anchorage', country: 'United States', timeZone: 'America/Anchorage' },
    { name: 'Honolulu', country: 'United States', timeZone: 'Pacific/Honolulu' },
  ];

  root.CITIES = CITIES;
})(typeof window !== 'undefined' ? window : globalThis);
