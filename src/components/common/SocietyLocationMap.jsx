import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  isGoogleMapsConfigured,
  loadGoogleMapsJsApi,
} from "../../services/googleMapsService";
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  MdAdd,
  MdRemove,
  MdCenterFocusStrong,
  MdMap,
  MdSatelliteAlt,
  MdTerrain,
} from "react-icons/md";

/**
 * SocietyLocationMap
 *
 * Fully featured Google Maps style interactive map:
 * - Google Road, Hybrid Satellite, and Terrain tile layers
 * - Smooth Google Maps style zoom (+/-) and re-center controls
 * - High resolution zoom up to level 21
 * - Google red pin marker with precision tip anchor and drag support
 * - Dynamic geofence radius circle overlay
 * - Non-intrusive pan & zoom handling (does not fight user gestures)
 */

const FALLBACK_CENTER = [20.5937, 78.9629];
const FALLBACK_ZOOM = 5;

/* ── Google Maps Tile Servers ────────────────────────────────────────────── */
const GOOGLE_ROAD_URL =
  import.meta.env.VITE_MAP_ROAD_URL ||
  "https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";
const GOOGLE_SAT_URL =
  import.meta.env.VITE_MAP_SAT_URL ||
  "https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}";
const GOOGLE_TERRAIN_URL =
  import.meta.env.VITE_MAP_TERRAIN_URL ||
  "https://{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}";

const GOOGLE_SUBDOMAINS = ["mt0", "mt1", "mt2", "mt3"];
const GOOGLE_ATTR =
  '&copy; <a href="https://maps.google.com" target="_blank" rel="noopener noreferrer">Google Maps</a>';

const LAYERS = [
  {
    id: "road",
    name: "Map",
    icon: MdMap,
    url: GOOGLE_ROAD_URL,
    subdomains: GOOGLE_SUBDOMAINS,
    attribution: GOOGLE_ATTR,
  },
  {
    id: "satellite",
    name: "Satellite",
    icon: MdSatelliteAlt,
    url: GOOGLE_SAT_URL,
    subdomains: GOOGLE_SUBDOMAINS,
    attribution: GOOGLE_ATTR,
  },
  {
    id: "terrain",
    name: "Terrain",
    icon: MdTerrain,
    url: GOOGLE_TERRAIN_URL,
    subdomains: GOOGLE_SUBDOMAINS,
    attribution: GOOGLE_ATTR,
  },
];

/* ── Google-style Red Pin ─────────────────────────────────────────────────── */
const PIN_SVG =
  '<svg width="34" height="48" viewBox="0 0 34 48" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0px 3px 6px rgba(0,0,0,0.45));">' +
  '<path d="M17 0C7.611 0 0 7.611 0 17C0 28.5 17 48 17 48C17 48 34 28.5 34 17C34 7.611 26.389 0 17 0Z" fill="#EA4335"/>' +
  '<path d="M17 2C8.716 2 2 8.716 2 17C2 26.8 15.5 43.6 17 45.4C18.5 43.6 32 26.8 32 17C32 8.716 25.284 2 17 2Z" fill="#EA4335"/>' +
  '<circle cx="17" cy="16.5" r="6.5" fill="#FFFFFF"/>' +
  '<circle cx="17" cy="16.5" r="4.2" fill="#C5221F"/>' +
  '</svg>';

/** Map click / pick listener */
function PickHandler({ onMove }) {
  useMapEvents({
    click: (e) => {
      onMove(e.latlng.lat, e.latlng.lng, "click");
    },
  });
  return null;
}

/** Controls smooth viewport framing on initial load, search selection, or external updates */
function ViewController({ latitude, longitude, radius, flyCount, ready }) {
  const map = useMap();
  const initialFrameDone = useRef(false);
  const lastFlyRef = useRef(flyCount);

  // Initial bounds framing
  useEffect(() => {
    if (!ready || latitude == null || longitude == null) return;
    if (!initialFrameDone.current) {
      initialFrameDone.current = true;
      map.invalidateSize();
      const bounds = L.latLng(latitude, longitude).toBounds(
        Math.max(radius || 50, 1) * 2.5
      );
      map.fitBounds(bounds, { padding: [40, 40], animate: false, maxZoom: 17 });
    }
  }, [map, ready, latitude, longitude, radius]);

  // Trigger smooth flight to location when user picks a search result or hits GPS
  useEffect(() => {
    if (!ready || latitude == null || longitude == null) return;
    if (flyCount !== lastFlyRef.current) {
      lastFlyRef.current = flyCount;
      map.invalidateSize();
      map.flyTo([latitude, longitude], Math.max(map.getZoom(), 17), {
        duration: 0.9,
      });
    }
  }, [map, ready, latitude, longitude, flyCount]);

  return null;
}

/** Custom Google Maps styled floating zoom and center controls */
function GoogleMapControls({ onRecenter, hasPoint }) {
  const map = useMap();

  return (
    <div className="set-loc__map-controls">
      {hasPoint && (
        <button
          type="button"
          className="set-loc__ctrl-btn set-loc__ctrl-btn--recenter"
          onClick={onRecenter}
          title="Center on society location"
          aria-label="Center on society location"
        >
          <MdCenterFocusStrong size={19} />
        </button>
      )}

      <div className="set-loc__zoom-box">
        <button
          type="button"
          className="set-loc__ctrl-btn set-loc__ctrl-btn--top"
          onClick={() => map.zoomIn()}
          title="Zoom in"
          aria-label="Zoom in"
        >
          <MdAdd size={20} />
        </button>
        <div className="set-loc__ctrl-divider" />
        <button
          type="button"
          className="set-loc__ctrl-btn set-loc__ctrl-btn--bottom"
          onClick={() => map.zoomOut()}
          title="Zoom out"
          aria-label="Zoom out"
        >
          <MdRemove size={20} />
        </button>
      </div>
    </div>
  );
}

/** Map / Satellite / Terrain pill switcher */
function LayerToggle({ layer, setLayer, mapLabel = "Map", satelliteLabel = "Satellite", terrainLabel = "Terrain" }) {
  const stop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.nativeEvent) e.nativeEvent.stopImmediatePropagation();
  };

  const getLabel = (id) => {
    if (id === "road") return mapLabel;
    if (id === "satellite") return satelliteLabel;
    return terrainLabel;
  };

  return (
    <div
      className="set-loc__layers"
      onPointerDown={stop}
      onClick={stop}
      onMouseDown={stop}
      onTouchStart={stop}
      role="group"
      aria-label="Map layers"
    >
      {LAYERS.map(({ id, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={`set-loc__layer${layer === id ? " is-active" : ""}`}
          onClick={() => setLayer(id)}
          aria-pressed={layer === id}
        >
          <Icon size={14} aria-hidden="true" />
          <span>{getLabel(id)}</span>
        </button>
      ))}
    </div>
  );
}

/** Announces when Leaflet map instance is fully mounted and measured */
function ReadySignal({ onReady }) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  return null;
}

function GoogleMapsJsCanvas({
  latitude,
  longitude,
  radius,
  onMove,
  onReady,
  flyCount,
  layer,
  setLayer,
  mapLabel,
  satelliteLabel,
  terrainLabel,
  onFallback,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const onMoveRef = useRef(onMove);
  const lastFlyRef = useRef(flyCount);
  const initialFramedRef = useRef(false);

  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  const hasPoint = latitude != null && longitude != null;

  useEffect(() => {
    let cancelled = false;
    loadGoogleMapsJsApi()
      .then((gmaps) => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        const center = hasPoint
          ? { lat: Number(latitude), lng: Number(longitude) }
          : { lat: FALLBACK_CENTER[0], lng: FALLBACK_CENTER[1] };

        const map = new gmaps.Map(containerRef.current, {
          center,
          zoom: hasPoint ? 17 : FALLBACK_ZOOM,
          mapTypeId: layer === "satellite" ? "hybrid" : layer === "terrain" ? "terrain" : "roadmap",
          disableDefaultUI: true,
          gestureHandling: "greedy",
          clickableIcons: true,
        });

        const circle = new gmaps.Circle({
          map: hasPoint ? map : null,
          center,
          radius: Math.max(Number(radius) || 50, 1),
          strokeColor: "#10b981",
          strokeOpacity: 0.9,
          strokeWeight: 2,
          fillColor: "#10b981",
          fillOpacity: 0.16,
          clickable: false,
        });

        const marker = new gmaps.Marker({
          map: hasPoint ? map : null,
          position: center,
          draggable: true,
          title: "Society location",
        });

        marker.addListener("dragend", (e) => {
          const lat = e?.latLng?.lat?.();
          const lng = e?.latLng?.lng?.();
          if (typeof lat === "number" && typeof lng === "number") {
            onMoveRef.current?.(lat, lng, "dragend");
          }
        });

        map.addListener("click", (e) => {
          const lat = e?.latLng?.lat?.();
          const lng = e?.latLng?.lng?.();
          if (typeof lat === "number" && typeof lng === "number") {
            onMoveRef.current?.(lat, lng, "click");
          }
        });

        mapRef.current = map;
        markerRef.current = marker;
        circleRef.current = circle;
        if (hasPoint) initialFramedRef.current = true;
        onReady?.();
      })
      .catch(() => {
        if (!cancelled) onFallback?.();
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const circle = circleRef.current;
    if (!map || !marker || !circle) return;

    if (hasPoint) {
      const pos = { lat: Number(latitude), lng: Number(longitude) };
      marker.setPosition(pos);
      marker.setMap(map);
      circle.setCenter(pos);
      circle.setRadius(Math.max(Number(radius) || 50, 1));
      circle.setMap(map);

      if (!initialFramedRef.current || flyCount !== lastFlyRef.current) {
        initialFramedRef.current = true;
        lastFlyRef.current = flyCount;
        map.panTo(pos);
        if ((map.getZoom() || 0) < 17) map.setZoom(17);
      }
    } else {
      marker.setMap(null);
      circle.setMap(null);
    }
  }, [hasPoint, latitude, longitude, radius, flyCount]);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setMapTypeId(
      layer === "satellite" ? "hybrid" : layer === "terrain" ? "terrain" : "roadmap"
    );
  }, [layer]);

  const handleZoomIn = () => {
    if (!mapRef.current) return;
    mapRef.current.setZoom((mapRef.current.getZoom() || 17) + 1);
  };

  const handleZoomOut = () => {
    if (!mapRef.current) return;
    mapRef.current.setZoom(Math.max((mapRef.current.getZoom() || 17) - 1, 3));
  };

  const handleRecenter = () => {
    if (!mapRef.current || !hasPoint) return;
    mapRef.current.panTo({ lat: Number(latitude), lng: Number(longitude) });
    if ((mapRef.current.getZoom() || 0) < 17) mapRef.current.setZoom(17);
  };

  return (
    <div className="set-loc__map-canvas-wrap" style={{ width: "100%", height: "100%", position: "relative" }}>
      <div ref={containerRef} style={{ width: "100%", height: "100%", minHeight: "380px" }} />
      <LayerToggle
        layer={layer}
        setLayer={setLayer}
        mapLabel={mapLabel}
        satelliteLabel={satelliteLabel}
        terrainLabel={terrainLabel}
      />
      <div className="set-loc__zoom-controls" aria-label="Map controls">
        <button
          type="button"
          className="set-loc__zoom-btn"
          onClick={handleRecenter}
          disabled={!hasPoint}
          title="Re-center on pin"
          aria-label="Re-center on pin"
        >
          <MdCenterFocusStrong size={17} />
        </button>
        <div className="set-loc__zoom-box">
          <button type="button" className="set-loc__zoom-btn" onClick={handleZoomIn} title="Zoom in" aria-label="Zoom in">
            <MdAdd size={19} />
          </button>
          <button type="button" className="set-loc__zoom-btn" onClick={handleZoomOut} title="Zoom out" aria-label="Zoom out">
            <MdRemove size={19} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SocietyLocationMap({
  latitude,
  longitude,
  radius,
  onMove,
  onReady,
  flyCount = 0,
  mapLabel = "Map",
  satelliteLabel = "Satellite",
  terrainLabel = "Terrain",
}) {
  const [ready, setReady] = useState(false);
  const mapRef = useRef(null);
  const [layer, setLayer] = useState("road");
  const [useFallbackLeaflet, setUseFallbackLeaflet] = useState(!isGoogleMapsConfigured());

  useEffect(() => {
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      setUseFallbackLeaflet(true);
      if (typeof prevAuthFailure === "function") prevAuthFailure();
    };
    return () => {
      window.gm_authFailure = prevAuthFailure;
    };
  }, []);
  const activeLayer = LAYERS.find((l) => l.id === layer) || LAYERS[0];

  const handleReady = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);

  // Google Pin icon
  const icon = useMemo(
    () =>
      L.divIcon({
        className: "set-loc-google-pin",
        html: PIN_SVG,
        iconSize: [34, 48],
        iconAnchor: [17, 48],
      }),
    []
  );

  const hasPoint = latitude != null && longitude != null;
  const center = hasPoint ? [latitude, longitude] : FALLBACK_CENTER;

  const handleRecenter = useCallback(() => {
    if (!mapRef.current || !hasPoint) return;
    mapRef.current.flyTo([latitude, longitude], Math.max(mapRef.current.getZoom(), 17), {
      duration: 0.6,
    });
  }, [hasPoint, latitude, longitude]);

  if (!useFallbackLeaflet) {
    return (
      <GoogleMapsJsCanvas
        latitude={latitude}
        longitude={longitude}
        radius={radius}
        onMove={onMove}
        onReady={handleReady}
        flyCount={flyCount}
        layer={layer}
        setLayer={setLayer}
        mapLabel={mapLabel}
        satelliteLabel={satelliteLabel}
        terrainLabel={terrainLabel}
        onFallback={() => setUseFallbackLeaflet(true)}
      />
    );
  }

  return (
    <div className="set-loc__map-canvas-wrap" style={{ width: "100%", height: "100%", position: "relative" }}>
      <MapContainer
        ref={mapRef}
        className="set-loc__leaflet" style={{ width: "100%", height: "100%", minHeight: "380px" }}
        center={center}
        zoom={hasPoint ? 17 : FALLBACK_ZOOM}
        minZoom={3}
        maxZoom={21}
        scrollWheelZoom={true}
        doubleClickZoom={true}
        zoomControl={false}
        attributionControl={false}
      >
        <TileLayer
          key={activeLayer.id}
          url={activeLayer.url}
          subdomains={activeLayer.subdomains}
          maxZoom={21}
          maxNativeZoom={20}
          attribution={activeLayer.attribution}
        />

        {hasPoint && (
          <>
            <Circle
              center={[latitude, longitude]}
              radius={Math.max(radius || 50, 1)}
              pathOptions={{
                color: "#10b981",
                weight: 2,
                opacity: 0.9,
                fillColor: "#10b981",
                fillOpacity: 0.16,
              }}
            />
            <Marker
              position={[latitude, longitude]}
              icon={icon}
              draggable
              keyboard
              title="Society location"
              eventHandlers={{
                dragend: (e) => {
                  const p = e.target.getLatLng();
                  // Commit the final pin position only. Reverse geocoding is
                  // descriptive and must never replace the exact dragged point.
                  onMove(p.lat, p.lng, "dragend");
                },
              }}
            />
          </>
        )}

        <PickHandler onMove={onMove} />

        <LayerToggle
          layer={layer}
          setLayer={setLayer}
          mapLabel={mapLabel}
          satelliteLabel={satelliteLabel}
          terrainLabel={terrainLabel}
        />

        <GoogleMapControls onRecenter={handleRecenter} hasPoint={hasPoint} />

        <ViewController
          latitude={latitude}
          longitude={longitude}
          radius={radius}
          flyCount={flyCount}
          ready={ready}
        />

        <ReadySignal onReady={handleReady} />
      </MapContainer>
    </div>
  );
}
