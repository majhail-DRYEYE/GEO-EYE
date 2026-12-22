import { NextResponse } from 'next/server';
import { inferLocation } from '@/lib/geo';
import type { Article } from '@/lib/types';

export const revalidate = 0;

function categoryFor(title: string): string {
  const t = title.toLowerCase();
  if (/war|attack|missile|military|troops|airstrike|ceasefire|weapon|army|navy|drone/.test(t)) return 'Conflict & Security';
  if (/election|president|parliament|minister|government|vote|political/.test(t)) return 'Politics';
  if (/sanction|trade|tariff|oil|economy|market|central bank|currency/.test(t)) return 'Economics';
  if (/talks|diplomat|summit|agreement|ambassador|foreign minister/.test(t)) return 'Diplomacy';
  return 'World Affairs';
}

export async function GET() {
  const endpoint = 'https://api.gdeltproject.org/api/v2/doc/doc?query=(war%20OR%20conflict%20OR%20diplomacy%20OR%20sanctions%20OR%20election%20OR%20military%20OR%20geopolitical)&mode=ArtList&format=json&maxrecords=75&sort=DateDesc&timespan=24h';
  try {
    const response = await fetch(endpoint, { headers: { 'User-Agent': 'WorldIntelligenceMVP/0.1 (public news discovery)' }, cache: 'no-store', signal: AbortSignal.timeout(18000) });
    if (!response.ok) throw new Error(`GDELT returned ${response.status}`);
    const payload = await response.json();
    const articles: Article[] = (payload.articles ?? []).map((a: any, i: number) => {
      const title = String(a.title ?? 'Untitled report').replace(/\s+/g, ' ').trim();
      const geo = inferLocation(title);
      return {
        id: `${a.url ?? 'article'}-${i}`,
        title,
        url: String(a.url ?? ''),
        domain: String(a.domain ?? 'Unknown publisher'),
        sourceCountry: String(a.sourcecountry ?? 'Unknown'),
        language: String(a.language ?? 'Unknown'),
        publishedAt: a.seendate ? String(a.seendate) : null,
        image: a.socialimage ? String(a.socialimage) : null,
        summary: 'Open the original publisher report for the full story. This MVP does not reproduce article text.',
        category: categoryFor(title),
        ...geo,
      };
    }).filter((a: Article) => a.url && a.title);
    return NextResponse.json({ articles, fetchedAt: new Date().toISOString(), source: 'GDELT DOC API', note: 'Discovery metadata only. Location is heuristic and may be unknown; verify event location in the original report.' }, { headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' } });
  } catch (error) {
    return NextResponse.json({ articles: [], fetchedAt: new Date().toISOString(), source: 'GDELT DOC API', error: error instanceof Error ? error.message : 'News source unavailable', note: 'Live feed could not be retrieved. Retry later.' }, { status: 200 });
  }
}
