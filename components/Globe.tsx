
'use client';

import dynamic from 'next/dynamic';
import { useMemo, useRef, useEffect, useState } from 'react';
import type { Article } from '@/lib/types';
import { countries } from '@/lib/geo';

const GlobeView = dynamic(() => import('react-globe.gl'), {
  ssr: false
});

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
  onSelect
}: {
  articles: Article[];
  onSelect: (a: Article) => void;
}) {
  const globeRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [dimensions, setDimensions] = useState({
    width: 900,
    height: 560
  });

  const [countryFeatures, setCountryFeatures] = useState<CountryFeature[]>([]);
  const [hoveredCountry, setHoveredCountry] = useState<any>(null);
  const [earthTexture, setEarthTexture] = useState<string | null>(null);

  // Load actual country boundary data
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
          console.error('Country boundary loading failed:', error);
        }
      });

    return () => controller.abort();
  }, []);
  useEffect(() => {
  const image = new Image();
  image.crossOrigin = 'anonymous';

  image.onload = () => {
    const canvas = document.createElement('canvas');

    canvas.width = 4096;
    canvas.height = 2048;

    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    ctx.filter = 'brightness(0.48) contrast(1.18) saturate(0.65)';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    try {
      setEarthTexture(canvas.toDataURL('image/jpeg', 0.94));
    } catch (error) {
      console.error('Earth texture processing failed:', error);
    }
  };

  image.onerror = () => {
    console.error('Could not load high-resolution Earth texture');
  };

  image.src =
    'https://upload.wikimedia.org/wikipedia/commons/0/04/Solarsystemscope_texture_8k_earth_daymap.jpg';
}, []);

  // Fit globe to its actual container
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

  // Keep valid article coordinates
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

  // Conflict-related country-level signals.
  // These are inferred centroids, NOT precise incident locations.
  const conflictSignals = useMemo(
    () =>
      points.filter(
        article => article.category === 'Conflict & Security'
      ),
    [points]
  );

  const getPointColor = (article: any) => {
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
  };

  // Configure globe after WebGL initialisation
  const handleGlobeReady = () => {
    const globe = globeRef.current;
    if (!globe) return;

    globe.resumeAnimation();

    const controls = globe.controls();

    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.32;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.minDistance = 150;
    controls.maxDistance = 450;

    globe.pointOfView(
      {
        lat: 22,
        lng: 15,
        altitude: 1.65
      },
      1800
    );

    controls.update();

    globe.renderer().setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.5)
    );
  };

  return (
    <div className="globe-wrap" ref={containerRef}>
      <GlobeView
        ref={globeRef}
        width={dimensions.width}
        height={dimensions.height}

        // Dark Earth texture
        globeImageUrl={
  earthTexture ||
  'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-dark.jpg'
}

        // Space background
        backgroundImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/night-sky.png"
        backgroundColor="#02040b"

        // Atmospheric glow
        showAtmosphere={true}
        atmosphereColor="#397fc1"
        atmosphereAltitude={0.13}

        // Stable globe geometry
        globeCurvatureResolution={4}

        rendererConfig={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance'
        }}

        animateIn={true}
        waitForGlobeReady={true}

        // Country outlines
        polygonsData={countryFeatures}
        polygonGeoJsonGeometry="geometry"
        polygonAltitude={(feature: any) =>
          feature === hoveredCountry ? 0.009 : 0.003
        }
        polygonCapColor={(feature: any) =>
          feature === hoveredCountry
            ? 'rgba(35, 110, 155, 0.20)'
            : 'rgba(5, 12, 22, 0.015)'
        }
        polygonSideColor={() => 'rgba(30, 65, 95, 0.12)'}
        polygonStrokeColor={() => 'rgba(125, 165, 195, 0.62)'}
        polygonLabel={(feature: any) =>
          `<div style="background:#07111e;color:#e5edf5;padding:8px 11px;border:1px solid #36516a;border-radius:6px;font-family:Arial,sans-serif;font-size:12px">
            <strong>${feature.properties.ADMIN || feature.properties.NAME}</strong>
          </div>`
        }
        onPolygonHover={(feature: any) => {
          setHoveredCountry(feature || null);
        }}
        polygonsTransitionDuration={250}

        // Country name labels
        labelsData={countries}
        labelLat="lat"
        labelLng="lng"
        labelText="name"
        labelSize={0.65}
        labelDotRadius={0.12}
        labelColor={() => 'rgba(210, 225, 240, 0.85)'}
        labelAltitude={0.012}
        labelResolution={2}

        // Conflict signal rings
        ringsData={conflictSignals}
        ringLat="lat"
        ringLng="lng"
        ringColor={() => (t: number) =>
          `rgba(255, 65, 65, ${1 - t})`
        }
        ringMaxRadius={3}
        ringPropagationSpeed={1.2}
        ringRepeatPeriod={1800}

        // Individual news markers
        pointsData={points}
        pointLat="lat"
        pointLng="lng"
        pointColor={getPointColor}
        pointRadius={0.18}
        pointAltitude={0.012}
        pointResolution={10}
        pointLabel={(article: any) =>
          `${article.title} — ${article.domain} — Inferred country location`
        }
        pointsMerge={false}
        pointsTransitionDuration={400}

        enablePointerInteraction={true}
        showPointerCursor={true}

        onPointClick={(point: any) => {
          onSelect(point as Article);
        }}

        onGlobeReady={handleGlobeReady}
      />
    </div>
  );
}


