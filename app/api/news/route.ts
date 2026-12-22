import { NextResponse } from 'next/server';
import { inferLocation } from '@/lib/geo';
import type { Article } from '@/lib/types';

// Cache the server response for five minutes. This prevents every public
// visitor and every browser refresh from independently hitting GDELT.
export const revalidate = 300;

function categoryFor(title: string): string {
  const t = title.toLowerCase();
  if (/war|attack|missile|military|troops|airstrike|ceasefire|weapon|army|navy|drone|clash/.test(t)) return 'Conflict & Security';
  if (/election|president|parliament|minister|government|vote|political/.test(t)) return 'Politics';
  if (/sanction|trade|tariff|oil|economy|market|central bank|currency/.test(t)) return 'Economics';
  if (/talks|diplomat|summit|agreement|ambassador|foreign minister/.test(t)) return 'Diplomacy';
  return 'World Affairs';
}

export async function GET() {
  const endpoint =
    'https://api.gdeltproject.org/api/v2/doc/doc?query=(war%20OR%20conflict%20OR%20diplomacy%20OR%20sanctions%20OR%20election%20OR%20military%20OR%20geopolitical)&mode=ArtList&format=json&maxrecords=50&sort=DateDesc&timespan=24h';

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      // Next.js Data Cache: shared by requests handled by this deployment.
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const retryAfter = response.headers.get('retry-after') ?? '60';
      const status = response.status;
      return NextResponse.json(
        {
          articles: [],
          fetchedAt: new Date().toISOString(),
          source: 'GDELT DOC API',
          error: status === 429
            ? 'GDELT is rate-limiting requests. The feed will retry after a cooldown.'
            : `GDELT returned HTTP ${status}.`,
          retryAfterSeconds: Number(retryAfter) || 60,
          note: 'The server caches successful responses for five minutes to reduce upstream requests.',
        },
        {
          status: 503,
          headers: {
            'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
            'Retry-After': retryAfter,
          },
        },
      );
    }

    const payload = await response.json();
    const rawArticles = Array.isArray(payload.articles) ? payload.articles : [];

    const articles: Article[] = rawArticles.map((a: any, i: number) => {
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
        summary: 'Open the original publisher report for the full story. This platform displays discovery metadata, not the full article.',
        category: categoryFor(title),
        ...geo,
      };
    }).filter((a: Article) => a.url && a.title);

    return NextResponse.json(
      {
        articles,
        fetchedAt: new Date().toISOString(),
        source: 'GDELT DOC API',
        note: 'Discovery metadata only. Country matches are heuristic and are not verified incident coordinates.',
      },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown network error';
    return NextResponse.json(
      {
        articles: [],
        fetchedAt: new Date().toISOString(),
        source: 'GDELT DOC API',
        error: `News provider connection failed: ${message}`,
        note: 'This is a provider connection failure, not evidence that no geopolitical news exists.',
      },
      { status: 503, headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
    );
  }
}

   
