
'use client';

import { useCallback, useRef } from 'react';
import Globe from 'react-globe.gl';

type GlobeRendererProps = {
  width: number;
  height: number;
  earthTexture: string | null;
  countryFeatures: any[];
  hoveredCountry: any;
  setHoveredCountry: (feature: any) => void;
  countries: any[];
  points: any[];
  conflictSignals: any[];
  getPointColor: (article: any) => string;
  onSelect: (article: any) => void;
  onCountrySelect: (feature: any) => void;
};

export default function GlobeRenderer({
  width,
  height,
  earthTexture,
  countryFeatures,
  hoveredCountry,
  setHoveredCountry,
  countries,
  points,
  conflictSignals,
  getPointColor,
  onSelect,
  onCountrySelect
}: GlobeRendererProps) {
  const globeRef = useRef<any>(null);

  const handleGlobeReady = useCallback(() => {
    const globe = globeRef.current;

    if (!globe) {
      console.error('GEO-EYE: Globe reference is unavailable.');
      return;
    }

    try {
      globe.resumeAnimation();

      const renderer = globe.renderer();

      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, 2)
      );

      const controls = globe.controls();
      const radius = globe.getGlobeRadius();

      controls.enabled = true;
      controls.enableRotate = true;
      controls.enablePan = false;
      controls.enableZoom = true;
      controls.enableDamping = false;

      controls.minDistance = radius * 1.2;
      controls.maxDistance = radius * 2.5;

      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.8;

      globe.pointOfView(
        {
          lat: 22,
          lng: 15,
          altitude: 0.65
        },
        0
      );

      controls.update();

      console.log('GEO-EYE: Globe controls initialized.');
      console.log('GEO-EYE: Automatic rotation enabled.');
      console.log('GEO-EYE: Enhanced conflict hotspots initialized.');
    } catch (error) {
      console.error(
        'GEO-EYE: Globe initialization failed:',
        error
      );
    }
  }, []);

  return (
    <Globe
      ref={globeRef}
      width={width}
      height={height}

      globeImageUrl={
        earthTexture ||
        'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-dark.jpg'
      }

      backgroundImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/night-sky.png"
      backgroundColor="#02040b"

      showAtmosphere={true}
      atmosphereColor="#397fc1"
      atmosphereAltitude={0.13}

      globeCurvatureResolution={4}

      rendererConfig={{
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      }}

      animateIn={false}
      waitForGlobeReady={true}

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
          <div style="margin-top:4px;color:#7dd3fc">Click to view country news</div>
        </div>`
      }

      onPolygonHover={(feature: any) => {
        setHoveredCountry(feature || null);
      }}

      onPolygonClick={(feature: any) => {
        if (feature) {
          onCountrySelect(feature);
        }
      }}

      polygonsTransitionDuration={250}

      labelsData={countries}
      labelLat="lat"
      labelLng="lng"
      labelText="name"
      labelSize={0.65}
      labelDotRadius={0.12}
      labelColor={() => 'rgba(210, 225, 240, 0.85)'}
      labelAltitude={0.012}
      labelResolution={2}

      // ENHANCED CONFLICT HOTSPOTS
      ringsData={conflictSignals}
      ringLat="lat"
      ringLng="lng"

      // Stronger intensity for countries with more reports
      ringColor={(hotspot: any) => (t: number) => {
        const intensity = Math.min(
          0.98,
          0.65 + (hotspot.count - 1) * 0.12
        );

        return `rgba(255, 35, 35, ${intensity * (1 - t)})`;
      }}

      // Larger rings for higher report counts
      ringMaxRadius={(hotspot: any) =>
        Math.min(
          4 + (hotspot.count - 1) * 2.5,
          12
        )
      }

      ringPropagationSpeed={1.4}
      ringRepeatPeriod={1800}

      // Country and report-count hover information
      ringLabel={(hotspot: any) =>
        `<div style="
          background:#100609;
          color:#ffffff;
          padding:10px 14px;
          border:1px solid #ef4444;
          border-radius:7px;
          font-family:Arial,sans-serif;
          font-size:12px;
        ">
          <strong style="font-size:14px;color:#ff6666">
            ${hotspot.locationName}
          </strong>
          <div style="margin-top:5px">
            Conflict-related reports:
            <strong>${hotspot.count}</strong>
          </div>
          <div style="margin-top:5px;color:#94a3b8;font-size:10px">
            Reporting volume · Not verified conflict severity
          </div>
        </div>`
      }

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
        onSelect(point);
      }}

      onGlobeReady={handleGlobeReady}
    />
  );
}
