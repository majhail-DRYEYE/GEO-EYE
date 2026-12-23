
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
  onSelect: (article: Article) => void;
}) {
  const globeRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const readyRef = useRef(false);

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

  // Load satellite Earth texture.
  useEffect(() => {
    let cancelled = false;
    const image = new Image();

    image.crossOrigin = 'anonymous';

    image.onload = () => {
      if (cancelled) return;

      const canvas = document.createElement('canvas');
      canvas.width = 4096;
      canvas.height = 2048;

      const context = canvas.getContext('2d');
      if (!context) return;

      context.filter =
        'brightness(0.43) contrast(1.32) saturate(0.62)';

      context.drawImage(
        image,
        0,
        0,
        canvas.width,
        canvas.height
      );

      context.filter = 'none';
      context.fillStyle = 'rgba(3, 12, 24, 0.20)';
      context.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      try {
        if (!cancelled) {
          setEarthTexture(
            canvas.toDataURL('image/jpeg', 0.94)
          );
        }
      } catch (error) {
        console.error(
          'Earth texture processing failed:',
          error
        );
      }
    };

    image.onerror = () => {
      console.error('Satellite Earth texture failed to load.');
    };

    image.src =
      'https://upload.wikimedia.org/wikipedia/commons/0/04/Solarsystemscope_texture_8k_earth_daymap.jpg';

    return () => {
      cancelled = true;
    };
  }, []);

  // Load country boundaries.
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
            'Country boundary loading failed:',
            error
          );
        }
      });

    return () => controller.abort();
  }, []);

  // Responsive globe dimensions.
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

  // Validate article coordinates.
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

  // Conflict signals.
  const conflictSignals = useMemo(
    () =>
      points.filter(
        article =>
          article.category === 'Conflict & Security'
      ),
    [points]
  );

  // Marker colours.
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

  // Configure camera and automatic rotation.
  const handleGlobeReady = useCallback(() => {
    const globe = globeRef.current;
    if (!globe) return;

    readyRef.current = true;

    globe.resumeAnimation();

    const renderer = globe.renderer();

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 2)
    );

    const controls = globe.controls();
    const radius = globe.getGlobeRadius();

    // Camera controls.
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enablePan = false;
    controls.enableZoom = true;

    // Prevent extreme zooming.
    controls.minDistance = radius * 1.15;
    controls.maxDistance = radius * 2.5;

    // Automatic rotation.
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.8;
    controls.enableDamping = false;

    // Set initial camera position.
    globe.pointOfView(
      {
        lat: 22,
        lng: 15,
        altitude: 0.35
      },
      0
    );

    controls.update();

    // Start continuous controls updates.
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    const animate = () => {
      if (!readyRef.current) return;

      controls.update();

      animationFrameRef.current =
        requestAnimationFrame(animate);
    };

    animate();

  }, []);

  // Stop animation when component unmounts.
  useEffect(() => {
    return () => {
      readyRef.current = false;

      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, []);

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
      <GlobeView
        ref={globeRef}
        width={dimensions.width}
        height={dimensions.height}

        // Earth texture.
        globeImageUrl={
          earthTexture ||
          'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-dark.jpg'
        }

        // Space background.
        backgroundImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/night-sky.png"
        backgroundColor="#02040b"

        // Atmospheric glow.
        showAtmosphere={true}
        atmosphereColor="#397fc1"
        atmosphereAltitude={0.13}

        // Globe geometry.
        globeCurvatureResolution={4}

        rendererConfig={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance'
        }}

        // Disable default entrance animation so it cannot
        // override the initial camera configuration.
        animateIn={false}
        waitForGlobeReady={true}

        // Country boundaries.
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

        polygonSideColor={() =>
          'rgba(30, 65, 95, 0.12)'
        }

        polygonStrokeColor={() =>
          'rgba(125, 165, 195, 0.62)'
        }

        polygonLabel={(feature: any) =>
          `<div style="background:#07111e;color:#e5edf5;padding:8px 11px;border:1px solid #36516a;border-radius:6px;font-family:Arial,sans-serif;font-size:12px">
            <strong>${feature.properties.ADMIN || feature.properties.NAME}</strong>
          </div>`
        }

        onPolygonHover={(feature: any) => {
          setHoveredCountry(feature || null);
        }}

        polygonsTransitionDuration={250}

        // Country labels.
        labelsData={countries}
        labelLat="lat"
        labelLng="lng"
        labelText="name"
        labelSize={0.65}
        labelDotRadius={0.12}
        labelColor={() =>
          'rgba(210, 225, 240, 0.85)'
        }
        labelAltitude={0.012}
        labelResolution={2}

        // Conflict signal rings.
        ringsData={conflictSignals}
        ringLat="lat"
        ringLng="lng"
        ringColor={() => (t: number) =>
          `rgba(255, 65, 65, ${1 - t})`
        }
        ringMaxRadius={3}
        ringPropagationSpeed={1.2}
        ringRepeatPeriod={1800}

        // News markers.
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
