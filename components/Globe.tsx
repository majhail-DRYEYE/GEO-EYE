
'use client';

import dynamic from 'next/dynamic';
import {
  useMemo,
  useRef,
  useEffect,
  useState,
  useCallback
} from 'react';

import type { Article } from '@/lib/types';
import { countries } from '@/lib/geo';

const GlobeRenderer = dynamic(
  () => import('./GlobeRenderer'),
  { ssr: false }
);

type CountryFeature = {
  type: string;
  properties: {
    ADMIN?: string;
    NAME?: string;
    ISO_A3?: string;
  };
  geometry: any;
};

export default function Globe({
  articles,
  onSelect,
  onCountrySelect
}: {
  articles: Article[];
  onSelect: (article: Article) => void;
  onCountrySelect: (country: string | null) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [dimensions, setDimensions] = useState({
    width: 900,
    height: 560
  });

  const [countryFeatures, setCountryFeatures] =
    useState<CountryFeature[]>([]);

  const [hoveredCountry, setHoveredCountry] =
    useState<any>(null);

  const [earthTexture, setEarthTexture] =
    useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const image = new Image();

    image.crossOrigin = 'anonymous';

    image.onload = () => {
      if (cancelled) return;

      // Process the texture pixel-by-pixel instead of relying on
      // CanvasRenderingContext2D.filter, which is not consistently
      // supported across mobile browsers.
      const canvas = document.createElement('canvas');
      canvas.width = 2048;
      canvas.height = 1024;

      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return;

      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      try {
        const frame = context.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = frame.data;
        const brightness = 0.43;
        const contrast = 1.32;
        const saturation = 0.62;

        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;

          const adjust = (channel: number) => {
            const desaturated = grey + (channel - grey) * saturation;
            return Math.max(0, Math.min(255,
              ((desaturated - 128) * contrast + 128) * brightness
            ));
          };

          // Apply a subtle deep-blue tint to match the desktop globe.
          pixels[i] = adjust(r) * 0.94;
          pixels[i + 1] = Math.min(255, adjust(g) * 0.98 + 1);
          pixels[i + 2] = Math.min(255, adjust(b) + 4);
        }

        context.putImageData(frame, 0, 0);
        context.fillStyle = 'rgba(3, 12, 24, 0.20)';
        context.fillRect(0, 0, canvas.width, canvas.height);
      } catch (processingError) {
        console.error('GEO-EYE: Pixel texture processing failed:', processingError);
        return;
      }

      try {
        if (!cancelled) {
          setEarthTexture(
            canvas.toDataURL('image/jpeg', 0.94)
          );
        }
      } catch (error) {
        console.error(
          'GEO-EYE: Earth texture processing failed:',
          error
        );
      }
    };

    image.onerror = () => {
      console.error(
        'GEO-EYE: Satellite Earth texture failed to load.'
      );
    };

    image.src =
      'https://upload.wikimedia.org/wikipedia/commons/0/04/Solarsystemscope_texture_8k_earth_daymap.jpg';

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetch(
      'https://raw.githubusercontent.com/vasturiano/globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson',
      { signal: controller.signal }
    )
      .then(response => {
        if (!response.ok) {
          throw new Error('Could not load country boundaries');
        }

        return response.json();
      })
      .then(data => {
        if (controller.signal.aborted) return;

        setCountryFeatures(
          (data.features || []).filter(
            (feature: CountryFeature) =>
              feature.properties?.ADMIN &&
              feature.properties.ADMIN !== 'Antarctica'
          )
        );
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          console.error(
            'GEO-EYE: Country boundary loading failed:',
            error
          );
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;

      setDimensions({
        width: Math.max(320, Math.floor(rect.width)),
        height: Math.max(400, Math.floor(rect.height))
      });
    });

    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  // Individual article markers
  const points = useMemo(
    () =>
      articles
        .filter(
          article =>
            article.lat != null &&
            article.lng != null &&
            Number.isFinite(Number(article.lat)) &&
            Number.isFinite(Number(article.lng))
        )
        .map(article => ({
          ...article,
          lat: Number(article.lat),
          lng: Number(article.lng)
        })),
    [articles]
  );

  // Aggregate conflict reports by country
  const conflictSignals = useMemo(() => {
    const grouped = new Map<
      string,
      {
        locationName: string;
        latTotal: number;
        lngTotal: number;
        count: number;
      }
    >();

    points
      .filter(
        article =>
          article.category === 'Conflict & Security' &&
          Boolean(article.locationName)
      )
      .forEach(article => {
        const countryName = article.locationName!.trim();

        const existing = grouped.get(countryName);

        if (existing) {
          existing.latTotal += article.lat;
          existing.lngTotal += article.lng;
          existing.count += 1;
        } else {
          grouped.set(countryName, {
            locationName: countryName,
            latTotal: article.lat,
            lngTotal: article.lng,
            count: 1
          });
        }
      });

    return Array.from(grouped.values()).map(country => ({
      locationName: country.locationName,
      lat: country.latTotal / country.count,
      lng: country.lngTotal / country.count,
      count: country.count
    }));
  }, [points]);

  // HOTSPOT DIAGNOSTICS
  useEffect(() => {
    console.log(
      'GEO-EYE: CONFLICT HOTSPOT DIAGNOSTICS'
    );

    console.log(
      'Total articles received:',
      articles.length
    );

    console.log(
      'Articles with valid coordinates:',
      points.length
    );

    console.log(
      'Conflict articles with country locations:',
      points.filter(
        article =>
          article.category === 'Conflict & Security' &&
          Boolean(article.locationName)
      ).length
    );

    console.table(conflictSignals);

    console.log(
      'Total conflict hotspots:',
      conflictSignals.length
    );
  }, [articles.length, points, conflictSignals]);

  const getPointColor = useCallback((article: any) => {
    switch (article.category) {
      case 'Conflict & Security':
        return '#ff4545';
      case 'Politics':
        return '#a78bfa';
      case 'Diplomacy':
        return '#38bdf8';
      case 'Economics':
        return '#fbbf24';
      default:
        return '#34d399';
    }
  }, []);

  const handleCountryClick = useCallback(
    (feature: CountryFeature) => {
      const countryName =
        feature.properties.ADMIN ||
        feature.properties.NAME;

      if (countryName) {
        onCountrySelect(countryName);
      }
    },
    [onCountrySelect]
  );

  return (
    <div
      className="globe-wrap"
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: '400px',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <GlobeRenderer
        width={dimensions.width}
        height={dimensions.height}
        earthTexture={earthTexture}
        countryFeatures={countryFeatures}
        hoveredCountry={hoveredCountry}
        setHoveredCountry={setHoveredCountry}
        countries={countries}
        points={points}
        conflictSignals={conflictSignals}
        getPointColor={getPointColor}
        onSelect={onSelect}
        onCountrySelect={handleCountryClick}
      />
    </div>
  );
}
