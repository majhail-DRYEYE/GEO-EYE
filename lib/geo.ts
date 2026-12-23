
export const countries = [
  { name: 'Ukraine', lat: 48.38, lng: 31.17, terms: ['ukraine', 'kyiv', 'kiev', 'kharkiv', 'odesa'] },
  { name: 'Russia', lat: 61.52, lng: 105.32, terms: ['russia', 'moscow', 'kremlin'] },
  { name: 'Israel', lat: 31.05, lng: 34.85, terms: ['israel', 'tel aviv', 'jerusalem', 'gaza'] },
  { name: 'Palestine', lat: 31.95, lng: 35.23, terms: ['palestine', 'west bank', 'ramallah'] },
  { name: 'Iran', lat: 32.43, lng: 53.69, terms: ['iran', 'tehran'] },
  { name: 'Pakistan', lat: 30.38, lng: 69.35, terms: ['pakistan', 'islamabad', 'karachi'] },
  { name: 'India', lat: 20.59, lng: 78.96, terms: ['india', 'new delhi', 'kashmir', 'manipur'] },
  { name: 'China', lat: 35.86, lng: 104.19, terms: ['china', 'beijing', 'taiwan strait'] },
  { name: 'Taiwan', lat: 23.70, lng: 120.96, terms: ['taiwan', 'taipei'] },
  { name: 'United States', lat: 37.09, lng: -95.71, terms: ['united states', 'u.s.', 'washington', 'white house'] },
  { name: 'United Kingdom', lat: 55.38, lng: -3.44, terms: ['united kingdom', 'britain', 'london'] },
  { name: 'France', lat: 46.23, lng: 2.21, terms: ['france', 'paris'] },
  { name: 'Germany', lat: 51.17, lng: 10.45, terms: ['germany', 'berlin'] },
  { name: 'Turkey', lat: 38.96, lng: 35.24, terms: ['turkey', 'türkiye', 'ankara', 'istanbul'] },
  { name: 'Syria', lat: 34.80, lng: 38.99, terms: ['syria', 'damascus'] },
  { name: 'Lebanon', lat: 33.85, lng: 35.86, terms: ['lebanon', 'beirut'] },
  { name: 'Sudan', lat: 12.86, lng: 30.22, terms: ['sudan', 'khartoum'] },
  { name: 'Myanmar', lat: 21.91, lng: 95.96, terms: ['myanmar', 'burma'] },
  { name: 'North Korea', lat: 40.34, lng: 127.51, terms: ['north korea', 'pyongyang'] },
  { name: 'South Korea', lat: 35.91, lng: 127.77, terms: ['south korea', 'seoul'] },
  { name: 'Japan', lat: 36.20, lng: 138.25, terms: ['japan', 'tokyo'] },
  { name: 'Brazil', lat: -14.24, lng: -51.93, terms: ['brazil', 'brasilia'] },
  { name: 'Mexico', lat: 23.63, lng: -102.55, terms: ['mexico', 'mexico city'] },
  { name: 'South Africa', lat: -30.56, lng: 22.94, terms: ['south africa', 'pretoria'] },
  { name: 'Ethiopia', lat: 9.15, lng: 40.49, terms: ['ethiopia', 'addis ababa'] },
  { name: 'Nigeria', lat: 9.08, lng: 8.68, terms: ['nigeria', 'abuja'] },
  { name: 'Yemen', lat: 15.55, lng: 48.52, terms: ['yemen', 'sanaa', 'aden'] },
  { name: 'Iraq', lat: 33.22, lng: 43.68, terms: ['iraq', 'baghdad'] },
  { name: 'Saudi Arabia', lat: 23.89, lng: 45.08, terms: ['saudi arabia', 'riyadh'] },
  { name: 'Egypt', lat: 26.82, lng: 30.80, terms: ['egypt', 'cairo'] },
  { name: 'Venezuela', lat: 6.42, lng: -66.59, terms: ['venezuela', 'caracas'] },
  { name: 'Afghanistan', lat: 33.94, lng: 67.71, terms: ['afghanistan', 'kabul'] },
  { name: 'Canada', lat: 56.13, lng: -106.35, terms: ['canada', 'ottawa'] },
  { name: 'Australia', lat: -25.27, lng: 133.78, terms: ['australia', 'canberra'] },
  { name: 'Serbia', lat: 44.0165, lng: 21.0059, terms: ['serbia', 'belgrade'] }
];

export function inferLocation(title: string) {
  const t = title.toLowerCase();

  const matches = countries.filter(country =>
    country.terms.some(term => t.includes(term))
  );

  if (matches.length !== 1) return {};

  const match = matches[0];

  return {
    locationName: match.name,
    lat: match.lat,
    lng: match.lng,
    locationConfidence: 'inferred' as const
  };
}
