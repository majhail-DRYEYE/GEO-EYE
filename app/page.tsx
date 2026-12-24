
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Clock3,
  Globe2,
  Layers3,
  RefreshCw,
  Search,
  ShieldCheck,
  X
} from 'lucide-react';

import Globe from '@/components/Globe';
import type { Article } from '@/lib/types';

type Feed = {
  articles: Article[];
  fetchedAt: string;
  source: string;
  note?: string;
  error?: string;
};

const categories = [
  'All',
  'Conflict & Security',
  'Politics',
  'Diplomacy',
  'Economics',
  'World Affairs'
];

function formatDate(v: string | null) {
  if (!v) return 'Time unavailable';

  const d = new Date(v);

  return Number.isNaN(d.getTime())
    ? v
    : d.toLocaleString();
}

const countryAliases: Record<string, string[]> = {
  'United States of America': ['United States'],
  'United States': ['United States'],
  'Russian Federation': ['Russia'],
  'Türkiye': ['Turkey'],
  'Turkey': ['Turkey'],
  'Republic of Korea': ['South Korea'],
  'Democratic Republic of the Congo': ['DR Congo'],
  'United Republic of Tanzania': ['Tanzania'],
  'Czechia': ['Czech Republic'],
  'Viet Nam': ['Vietnam']
};

function normalizeCountryName(name: string) {
  return name.trim().toLowerCase();
}

function countryMatches(
  articleCountry: string | null,
  selectedCountry: string
) {
  if (!articleCountry) return false;

  const selectedNames = [
    selectedCountry,
    ...(countryAliases[selectedCountry] || [])
  ];

  const articleNames = [
    articleCountry,
    ...(countryAliases[articleCountry] || [])
  ];

  return selectedNames.some(selected =>
    articleNames.some(article =>
      normalizeCountryName(selected) ===
      normalizeCountryName(article)
    )
  );
}

export default function Home() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Article | null>(null);

  const [selectedCountry, setSelectedCountry] =
    useState<string | null>(null);

  const [lastUpdated, setLastUpdated] =
    useState<string | null>(null);

  // Temporary country news preview
  const [showCountryPreview, setShowCountryPreview] =
    useState(false);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const r = await fetch('/api/news', {
        cache: 'no-store'
      });

      const d = await r.json();

      setFeed(d);
      setLastUpdated(d.fetchedAt);
    } catch {
      setFeed({
        articles: [],
        fetchedAt: new Date().toISOString(),
        source: 'GDELT',
        error: 'Unable to reach news service'
      });
    } finally {
      setLoading(false);
    }
  }, []);

  // Handle country selection from the globe
  const handleCountrySelect = useCallback(
    (country: string | null) => {
      setSelectedCountry(country);
      setShowCountryPreview(!!country);
    },
    []
  );

  // Automatically close the preview after 8 seconds
  useEffect(() => {
    if (!showCountryPreview) return;

    const timer = setTimeout(() => {
      setShowCountryPreview(false);
    }, 8000);

    return () => clearTimeout(timer);
  }, [showCountryPreview, selectedCountry]);

  useEffect(() => {
    load();

    const timer = setInterval(load, 60 * 60 * 1000);

    return () => clearInterval(timer);
  }, [load]);

  // Apply country, category and search filters together
  const articles = useMemo(
    () =>
      (feed?.articles ?? []).filter(a => {
        const matchesCategory =
          category === 'All' || a.category === category;

        const matchesSearch =
          `${a.title} ${a.domain} ${a.locationName ?? ''}`
            .toLowerCase()
            .includes(query.toLowerCase());

        const matchesCountry =
          !selectedCountry ||
          countryMatches(a.locationName, selectedCountry);

        return (
          matchesCategory &&
          matchesSearch &&
          matchesCountry
        );
      }),
    [feed, category, query, selectedCountry]
  );

  const mapped = (feed?.articles ?? []).filter(
    a => a.lat !== null && a.lng !== null
  ).length;

  // Preview headlines use the selected country's matching articles
  const previewArticles = articles.slice(0, 3);

  return (
    <main className="shell">

      {/* HEADER */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Globe2 size={23} />
          </div>

          <div>
            <div className="brand-name">
              WORLD <span>INTELLIGENCE</span>
            </div>

            <div className="brand-sub">
              GLOBAL GEOPOLITICAL NEWS MONITOR
            </div>
          </div>
        </div>

        <div className="top-status">
          <span className="live-dot" />
          OPEN SOURCE DISCOVERY
          <span className="status-divider" />
          <span className="muted">PUBLIC ACCESS</span>
        </div>
      </header>

      {/* INTRODUCTION */}
      <section className="intro">
        <div>
          <div className="eyebrow">
            GLOBAL SITUATIONAL AWARENESS
          </div>

          <h1>
            The world, <em>in context.</em>
          </h1>

          <p>
            Explore international developments through a geographic lens.
            Every report links back to its original publisher.
          </p>
        </div>

        <button
          className="refresh"
          onClick={load}
          disabled={loading}
        >
          <RefreshCw
            size={15}
            className={loading ? 'spin' : ''}
          />

          {loading ? 'Updating' : 'Refresh feed'}
        </button>
      </section>

      {/* STATISTICS */}
      <section className="stats">

        <div className="stat">
          <span className="stat-label">
            <Activity size={14} /> REPORTS DISCOVERED
          </span>

          <strong>{feed?.articles.length ?? '—'}</strong>
          <small>Past 24 hours · GDELT</small>
        </div>

        <div className="stat">
          <span className="stat-label">
            <Globe2 size={14} /> LOCATION MATCHES
          </span>

          <strong>{mapped}</strong>
          <small>Inferred country matches</small>
        </div>

        <div className="stat">
          <span className="stat-label">
            <Clock3 size={14} /> LAST FETCH
          </span>

          <strong className="time-stat">
            {lastUpdated
              ? new Date(lastUpdated).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                })
              : '—'}
          </strong>

          <small>
            {lastUpdated
              ? new Date(lastUpdated).toLocaleDateString()
              : 'Waiting for first fetch'}
          </small>
        </div>

        <div className="stat">
          <span className="stat-label">
            <ShieldCheck size={14} /> SOURCE POLICY
          </span>

          <strong className="policy-stat">ATTRIBUTED</strong>
          <small>Original links preserved</small>
        </div>

      </section>

      {/* MAIN WORKSPACE */}
      <section className="workspace">

        {/* GLOBE PANEL */}
        <div className="globe-panel">

          <div className="panel-heading">
            <div>
              <span className="eyebrow">
                01 / GEOGRAPHIC VIEW
              </span>

              <h2>Global activity map</h2>
            </div>

            <span className="panel-chip">
              <span className="live-dot" /> LIVE FEED
            </span>
          </div>

          <div className="globe-stage">

            {/* IMPORTANT:
                Globe receives ALL fetched articles.
                News-feed filters do not affect hotspot detection.
            */}
            <Globe
              articles={feed?.articles ?? []}
              onSelect={setSelected}
              onCountrySelect={handleCountrySelect}
            />

            {/* TEMPORARY COUNTRY NEWS PREVIEW */}
            {showCountryPreview && selectedCountry && (
              <div
                style={{
                  position: 'absolute',
                  top: '15px',
                  left: '15px',
                  right: '15px',
                  zIndex: 20,
                  maxWidth: '480px',
                  maxHeight: '260px',
                  overflowY: 'auto',
                  padding: '14px',
                  background: 'rgba(5, 14, 27, 0.96)',
                  border: '1px solid rgba(56, 189, 248, 0.45)',
                  borderRadius: '9px',
                  boxShadow: '0 8px 30px rgba(0,0,0,0.4)',
                  backdropFilter: 'blur(12px)',
                  color: '#e5edf5'
                }}
              >

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '10px'
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: '10px',
                        letterSpacing: '1.5px',
                        color: '#38bdf8',
                        marginBottom: '4px'
                      }}
                    >
                      COUNTRY INTELLIGENCE
                    </div>

                    <strong style={{ fontSize: '16px' }}>
                      {selectedCountry}
                    </strong>
                  </div>

                  <button
                    aria-label="Close country news preview"
                    onClick={() => setShowCountryPreview(false)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer',
                      fontSize: '20px',
                      padding: '2px 6px'
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>

                {previewArticles.length > 0 ? (
                  previewArticles.map(article => (
                    <button
                      key={article.id}
                      onClick={() => {
                        setSelected(article);
                        setShowCountryPreview(false);
                      }}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '9px 0',
                        background: 'transparent',
                        border: 'none',
                        borderTop: '1px solid rgba(148,163,184,0.16)',
                        color: '#dbeafe',
                        cursor: 'pointer',
                        fontSize: '12px',
                        lineHeight: 1.5
                      }}
                    >
                      <span
                        style={{
                          display: 'block',
                          color: '#38bdf8',
                          fontSize: '9px',
                          letterSpacing: '1px',
                          marginBottom: '3px'
                        }}
                      >
                        {article.category}
                      </span>

                      {article.title}
                    </button>
                  ))
                ) : (
                  <div
                    style={{
                      fontSize: '12px',
                      color: '#94a3b8',
                      padding: '10px 0'
                    }}
                  >
                    No location-matched reports currently available.
                  </div>
                )}

                <div
                  style={{
                    marginTop: '7px',
                    fontSize: '9px',
                    color: '#64748b',
                    letterSpacing: '0.8px'
                  }}
                >
                  PREVIEW · AUTOMATICALLY CLOSES IN 8 SECONDS
                </div>

              </div>
            )}

            <div className="globe-legend">
              <span>
                <i className="legend-dot red" />
                Inferred country match
              </span>

              <span className="legend-note">
                Not verified incident coordinates
              </span>
            </div>

          </div>

          <div className="map-note">
            <AlertCircle size={14} />

            Pins are approximate country centroids inferred from
            available article text. They do not establish where an event occurred.
          </div>

        </div>

        {/* NEWS FEED */}
        <aside className="feed-panel">

          <div className="panel-heading feed-heading">
            <div>
              <span className="eyebrow">
                02 / DEVELOPMENTS
              </span>

              <h2>
                News stream{' '}
                <span className="count">{articles.length}</span>
              </h2>
            </div>
          </div>

          {/* SELECTED COUNTRY INDICATOR */}
          {selectedCountry && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '10px 13px',
                marginBottom: '12px',
                background: 'rgba(56, 189, 248, 0.09)',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                borderRadius: '7px',
                color: '#bae6fd',
                fontSize: '12px'
              }}
            >
              <span>
                <Globe2
                  size={14}
                  style={{
                    display: 'inline',
                    verticalAlign: 'middle',
                    marginRight: '7px'
                  }}
                />

                Filtering: <strong>{selectedCountry}</strong>
              </span>

              <button
                onClick={() => {
                  setSelectedCountry(null);
                  setShowCountryPreview(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'transparent',
                  border: 'none',
                  color: '#bae6fd',
                  cursor: 'pointer',
                  fontSize: '11px'
                }}
              >
                <X size={13} /> All countries
              </button>
            </div>
          )}

          <div className="search-box">
            <Search size={15} />

            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search headlines or publishers"
            />
          </div>

          <div className="filters">
            {categories.map(c => (
              <button
                key={c}
                className={
                  category === c ? 'filter active' : 'filter'
                }
                onClick={() => setCategory(c)}
              >
                {c === 'Conflict & Security' ? 'Security' : c}
              </button>
            ))}
          </div>

          <div className="article-list">

            {loading && !feed ? (
              <div className="empty">
                Connecting to global news index…
              </div>
            ) : articles.length ? (
              articles.map(a => (
                <article className="article" key={a.id}>

                  <div className="article-meta">
                    <span className="article-category">
                      {a.category}
                    </span>

                    <span>{formatDate(a.publishedAt)}</span>
                  </div>

                  <button
                    className="article-title"
                    onClick={() => setSelected(a)}
                  >
                    {a.title}
                  </button>

                  <div className="article-foot">
                    <span>{a.domain}</span>

                    <span>
                      {a.locationName
                        ? `~ ${a.locationName}`
                        : 'Location unassigned'}
                    </span>
                  </div>

                  <a
                    className="source-link"
                    href={a.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    OPEN ORIGINAL REPORT <ArrowUpRight size={12} />
                  </a>

                </article>
              ))
            ) : (
              <div className="empty">
                No matching reports found. Try another filter or
                select All countries.
              </div>
            )}

          </div>
        </aside>

      </section>

      {/* FEED ERROR */}
      {feed?.error && (
        <div className="warning">
          <AlertCircle size={15} />

          Live source unavailable: {feed.error}.
          The dashboard will retry on refresh.
        </div>
      )}

      {/* TRANSPARENCY */}
      <section className="method">
        <div className="method-icon">
          <Layers3 size={18} />
        </div>

        <div>
          <b>Source and location transparency</b>

          <p>
            Articles are discovered through the configured RSS feeds.
            This dashboard displays publisher metadata and original links;
            it does not reproduce full articles. Country pins are inferred
            country-level matches, not verified event locations.
            Always consult the original report for context.
          </p>
        </div>
      </section>

      {/* FOOTER */}
      <footer>
        <span>WORLD INTELLIGENCE · EARLY ACCESS BUILD</span>

        <span>
          Independent news discovery · Not an official intelligence service
        </span>
      </footer>

      {/* ARTICLE DETAIL MODAL */}
      {selected && (
        <div
          className="modal-backdrop"
          onClick={() => setSelected(null)}
        >
          <div
            className="detail-modal"
            onClick={e => e.stopPropagation()}
          >
            <button
              className="close"
              onClick={() => setSelected(null)}
            >
              ×
            </button>

            <span className="eyebrow">REPORT DETAIL</span>

            <h2>{selected.title}</h2>

            <p className="detail-meta">
              {selected.domain} · {formatDate(selected.publishedAt)}
              {' · '}{selected.category}
            </p>

            <p className="detail-summary">
              {selected.summary}
            </p>

            <p className="detail-caveat">
              {selected.locationName
                ? `Possible country match: ${selected.locationName}. This is inferred and must be checked against the original source.`
                : 'No reliable country match was inferred.'}
            </p>

            <a
              className="primary-link"
              href={selected.url}
              target="_blank"
              rel="noreferrer"
            >
              Read original publisher report <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
      )}

    </main>
  );
}
