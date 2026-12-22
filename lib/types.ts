export type Article = {
  id: string;
  title: string;
  url: string;
  domain: string;
  sourceCountry: string;
  language: string;
  publishedAt: string | null;
  image: string | null;
  summary: string;
  category: string;
  locationName: string | null;
  lat: number | null;
  lng: number | null;
  locationConfidence: 'inferred' | 'unknown';
};
