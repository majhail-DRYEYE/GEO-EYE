# World Intelligence — free-first MVP

A public-facing geopolitical news discovery dashboard starter. It uses the GDELT DOC API for article discovery and a React/Three.js globe for geographic exploration.

## Current implementation
- Dark responsive dashboard.
- Interactive 3D globe.
- Live article discovery through a server-side Next.js API route.
- Search and category filters.
- Original publisher links and source metadata.
- Hourly client-side refresh, plus manual refresh.
- Explicit disclosure that headline-based country matches are approximate, not verified incident coordinates.

## Important limitations
This is an MVP, not a verified intelligence product. GDELT article metadata is a discovery source, not a guarantee of completeness, accuracy, or publisher credibility. The current location inference is a deliberately simple headline keyword heuristic and should never be presented as confirmed event geolocation. No AI-generated summaries or truth/credibility scores are included. The feed does not republish article bodies or images.

## Run locally
1. Install Node.js 20 or newer.
2. Extract this project.
3. In the project folder run:

```bash
npm install
npm run dev
```

4. Open http://localhost:3000

No API key is required for this first version.

## Free public deployment
- Push the folder to a GitHub repository.
- Import that repository into a Vercel account and deploy with the default Next.js settings.
- Alternatively use another host that supports Next.js server routes. GitHub Pages alone cannot run the `/api/news` route.
- Do not add secrets to the repository. This MVP has no required secrets.

## Next engineering milestones
1. Replace headline keyword geolocation with a robust entity/location extraction pipeline and human review.
2. Add a curated publisher registry with documented ownership, editorial standards, corrections policies, RSS/API terms and source-country metadata.
3. Add database-backed event records, article-to-event clustering, corrections and history.
4. Add server-side scheduled ingestion and resilient job monitoring. Browser refresh alone does not guarantee background ingestion while nobody is visiting.
5. Add multilingual processing and independent-source corroboration.
6. Add automated tests, rate limiting, caching, abuse protection and accessibility review.

## Data and licensing
GDELT is used as a news discovery source. Review GDELT's current terms and API guidance before commercial use. Always link to original publishers and respect each publisher's RSS/API terms and copyright. Do not scrape or republish full articles without permission.
