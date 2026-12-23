'use client';

import dynamic from 'next/dynamic';
import * as THREE from 'three';
import { useMemo, useRef, useEffect, useState, useCallback } from 'react';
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
  const animationRef = useRef<number | null>(null);
  const cloudsRef = useRef<THREE.Mesh | null>(null);

  const [dimensions, setDimensions] = useState({
    width: 900,
    height: 560
  });

  const [countryFeatures, setCountryFeatures] = useState<CountryFeature[]>([]);
  const [hoveredCountry, setHoveredCountry] = useState<any>(null);
  const [earthTexture, setEarthTexture] = useState<string | null>(null);

  // Load and darken the satellite Earth texture.
  useEffect(() => {
    let cancelled = false;
    const image = new Image();
    image.crossOrigin = 'anonymous';

    image.onload = () => {
      if (cancelled) return;

      const canvas = document.createElement('canvas');
      canvas.width = 4096;
      canvas.height = 2048;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Dark satellite appearance with visible terrain.
      ctx.filter = 'brightness(0.43) contrast(1.32) saturate(0.62)';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      ctx.filter = 'none';

      // Subtle cool dark grading, without hiding terrain.
      ctx.fillStyle = 'rgba(3, 12, 24, 0.20)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      try {
        if (!cancelled) {
          setEarthTexture(canvas.toDataURL('image/jpeg', 0.94));
        }
      } catch (error) {
        console.error('Earth texture processing failed:', error);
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

  // Responsive globe dimensions.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width <= 0) return;

      const width = Math.floor(rect.width);
      const height = Math.max(
        320,
        Math.floor(
          Math.min(
            rect.height || 560,
            width * 0.82,
            window.innerHeight * 0.78,
            680
          )
        )
      );

      setDimensions({ width, height });
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Valid news coordinates.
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

  // Camera controls: continuous rotation with a strict zoom range.
  const handleGlobeReady = useCallback(() => {
    const globe = globeRef.current;
    if (!globe) return;

    globe.resumeAnimation();

    globe.renderer().setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 2)
    );

    const controls = globe.controls();
    const radius = globe.getGlobeRadius();

    controls.enabled = true;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enableZoom = true;
    controls.enablePan = false;

    // Hard camera limits: prevent the globe becoming a tiny dot.
    controls.minDistance = radius * 1.35;
    controls.maxDistance = radius * 1.85;

    let longitude = 15;
    const latitude = 22;
    let interacting = false;
    let previousTime = 0;

    globe.pointOfView(
      { lat: latitude, lng: longitude, altitude: 0.65 },
      0
    );

    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    const onInteractionStart = () => {
      interacting = true;
    };

    const onInteractionEnd = () => {
      interacting = false;
      const view = globe.pointOfView();

      if (view && Number.isFinite(view.lng)) {
        longitude = view.lng;
      }
    };

    controls.addEventListener('start', onInteractionStart);
    controls.addEventListener('end', onInteractionEnd);

    const animate = (time: number) => {
      if (!globeRef.current) {
        animationRef.current = null;
        return;
      }

      const delta = previousTime
        ? Math.min(time - previousTime, 50)
        : 0;

      previousTime = time;

      if (!interacting) {
        // 360 degrees per 10 seconds.
        longitude = (longitude + delta * 0.036) % 360;

        // Preserve the user's zoom level while rotating.
        const currentView = globe.pointOfView();
        const currentAltitude = Number.isFinite(currentView?.altitude)
          ? currentView.altitude
          : 0.65;

        const safeAltitude = Math.max(
          0.35,
          Math.min(currentAltitude, 0.85)
        );

        globe.pointOfView(
          {
            lat: latitude,
            lng: longitude,
            altitude: safeAltitude
          },
          0
        );
      }

      // Enforce the camera distance even if controls behave unexpectedly.
      const camera = globe.camera();
      const target = controls.target;
      const offset = camera.position.clone().sub(target);
      const distance = offset.length();
      const maxDistance = radius * 1.85;

      if (distance > maxDistance) {
        offset.setLength(maxDistance);
        camera.position.copy(target).add(offset);
        controls.update();
      }

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    // Preserve the transparent cloud layer.
    const loader = new THREE.TextureLoader();

    loader.load(
      'https://clouds.matteason.co.uk/images/2048x1024/clouds-alpha.png',
      texture => {
        if (!globeRef.current || cloudsRef.current) {
          texture.dispose();
          return;
        }

        const geometry = new THREE.SphereGeometry(
          radius * 1.003,
          96,
          96
        );

        const material = new THREE.MeshPhongMaterial({
          map: texture,
          transparent: true,
          opacity: 0.20,
          depthWrite: false
        });

        const clouds = new THREE.Mesh(geometry, material);
        globe.scene().add(clouds);
        cloudsRef.current = clouds;
      },
      undefined,
      error => {
        console.error('Cloud texture failed:', error);
      }
    );
  }, []);
 
  
  // Clean up animation and cloud resources.
  useEffect(() => {
    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }

      const clouds = cloudsRef.current;

      if (clouds) {
        clouds.parent?.remove(clouds);
        clouds.geometry.dispose();

        const material = clouds.material as THREE.MeshPhongMaterial;
        material.map?.dispose();
        material.dispose();

        cloudsRef.current = null;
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
        minHeight: '360px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
      }}
    >
      <GlobeView
        ref={globeRef}
        width={dimensions.width}
        height={dimensions.height}

        // Darkened high-resolution satellite surface.
        globeImageUrl={
          earthTexture ||
          'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-dark.jpg'
        }

        // Restrained terrain relief.
        bumpImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-topology.png"

        // Deep-space background.
        backgroundImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/night-sky.png"
        backgroundColor="#02040b"

        // Blue atmospheric edge.
        showAtmosphere={true}
        atmosphereColor="#397fc1"
        atmosphereAltitude={0.13}

        globeCurvatureResolution={2}

        rendererConfig={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance'
        }}

        animateIn={true}
        waitForGlobeReady={true}

        // Raised country boundaries.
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

        // Country labels.
        labelsData={countries}
        labelLat="lat"
        labelLng="lng"
        labelText="name"
        labelSize={0.65}
        labelDotRadius={0.12}
        labelColor={() => 'rgba(210, 225, 240, 0.85)'}
        labelAltitude={0.012}
        labelResolution={2}

        // Conflict signal rings.
        ringsData={conflictSignals}
        ringLat="lat"
        ringLng="lng"
        ringColor={() => (t: number) => `rgba(255, 65, 65, ${1 - t})`}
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
