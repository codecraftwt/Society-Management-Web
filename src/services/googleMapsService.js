/**
 * Google Maps Platform service for Web
 * Uses Maps JavaScript API, Places API (New), and Geocoding API via VITE_GOOGLE_MAPS_API_KEY.
 */

let mapsScriptPromise = null;

export function getWebGoogleMapsKey() {
  return String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "").trim();
}

export function isGoogleMapsConfigured() {
  return Boolean(getWebGoogleMapsKey());
}

export function loadGoogleMapsJsApi() {
  const apiKey = getWebGoogleMapsKey();
  if (!apiKey) {
    return Promise.reject(new Error("Google Maps API key is not configured."));
  }
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser window is unavailable."));
  }
  if (window.google?.maps?.Map) {
    return Promise.resolve(window.google.maps);
  }
  if (mapsScriptPromise) {
    return mapsScriptPromise;
  }

  mapsScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-mazi-google-maps="1"]');
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.google?.maps) resolve(window.google.maps);
        else reject(new Error("Google Maps failed to initialize."));
      });
      existing.addEventListener("error", () => reject(new Error("Failed to load Google Maps script.")));
      return;
    }

    const script = document.createElement("script");
    script.dataset.maziGoogleMaps = "1";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        mapsScriptPromise = null;
        reject(new Error("Google Maps loaded without window.google.maps."));
      }
    };
    script.onerror = () => {
      mapsScriptPromise = null;
      reject(new Error("Failed to load Google Maps JavaScript API."));
    };
    document.head.appendChild(script);
  });

  return mapsScriptPromise;
}

/**
 * Places API (New) Autocomplete
 * https://places.googleapis.com/v1/places:autocomplete
 */
export async function autocompletePlacesNew(query, { lat = null, lng = null } = {}) {
  const apiKey = getWebGoogleMapsKey();
  const input = String(query || "").trim();
  if (input.length < 2) return [];

  // 1. Try Google Places API (New) REST
  if (apiKey) {
    try {
      const body = {
        input,
        includedRegionCodes: ["in"],
        languageCode: "en",
      };

      if (lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
        body.locationBias = {
          circle: {
            center: { latitude: Number(lat), longitude: Number(lng) },
            radius: 50000.0,
          },
        };
      }

      const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
        },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        const suggestions = Array.isArray(data?.suggestions) ? data.suggestions : [];
        const mapped = suggestions
          .map((s) => s?.placePrediction)
          .filter((p) => p && p.placeId)
          .map((p) => {
            const mainText = p.structuredFormat?.mainText?.text || p.text?.text || "";
            const secondaryText = p.structuredFormat?.secondaryText?.text || "";
            const fullText = p.text?.text || [mainText, secondaryText].filter(Boolean).join(", ");
            return {
              id: `gplace-${p.placeId}`,
              placeId: p.placeId,
              title: mainText || fullText,
              subtitle: secondaryText,
              label: fullText,
              lat: null,
              lng: null,
              source: "google_places",
            };
          });
        if (mapped.length > 0) return mapped;
      }
    } catch {
      // fall through to JS / Nominatim fallback
    }
  }

  // 2. Fallback to OpenStreetMap Nominatim search so suggestions still work if Places REST is restricted
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=6&q=${encodeURIComponent(input)}`,
      { headers: { Accept: "application/json" } }
    );
    if (nomRes.ok) {
      const items = await nomRes.json();
      if (Array.isArray(items)) {
        return items
          .filter((r) => r?.lat && r?.lon)
          .map((r, idx) => {
            const full = r.display_name || "";
            const parts = full.split(",").map((s) => s.trim()).filter(Boolean);
            const title = r.name || parts[0] || full;
            const subtitle = parts.slice(1).join(", ");
            return {
              id: `nom-${r.place_id || idx}`,
              placeId: null,
              title,
              subtitle,
              label: full,
              lat: Number(r.lat),
              lng: Number(r.lon),
              source: "nominatim",
            };
          });
      }
    }
  } catch {
    // ignore
  }

  return [];
}

/**
 * Places API (New) Place Details
 * Retrieves exact latitude, longitude, and formattedAddress for a selected placeId.
 */
export async function getPlaceDetailsNew(placeId) {
  const apiKey = getWebGoogleMapsKey();
  if (!apiKey || !placeId) {
    throw new Error("Missing Google Maps API key or placeId.");
  }

  const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
    method: "GET",
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "id,displayName,formattedAddress,location",
    },
  });

  if (!res.ok) {
    throw new Error(`Place Details failed (${res.status})`);
  }

  const place = await res.json();
  const lat = place?.location?.latitude;
  const lng = place?.location?.longitude;
  if (typeof lat !== "number" || typeof lng !== "number") {
    throw new Error("Google Place Details did not return coordinates.");
  }

  return {
    placeId: place.id || placeId,
    lat,
    lng,
    title: place?.displayName?.text || "",
    formattedAddress: place?.formattedAddress || "",
  };
}

/**
 * Reverse geocode coordinates using Google Geocoding API.
 */
export async function reverseGeocodeGoogle(lat, lng) {
  const apiKey = getWebGoogleMapsKey();
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return null;

  // 1. Try Google Maps JS Geocoder if already loaded in browser
  try {
    if (typeof window !== "undefined" && window.google?.maps?.Geocoder) {
      const geocoder = new window.google.maps.Geocoder();
      const jsResult = await new Promise((resolve) => {
        geocoder.geocode({ location: { lat: nLat, lng: nLng } }, (results, status) => {
          if (status === "OK" && Array.isArray(results) && results[0]?.formatted_address) {
            const first = results[0];
            resolve({
              title: first.formatted_address.split(",")[0] || "Pinned Location",
              formattedAddress: first.formatted_address,
            });
          } else {
            resolve(null);
          }
        });
      });
      if (jsResult) return jsResult;
    }
  } catch {
    // fall through to HTTP / Nominatim
  }

  // 2. Try Google Geocoding REST API
  if (apiKey) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(`${nLat},${nLng}`)}&key=${encodeURIComponent(apiKey)}`
      );
      if (res.ok) {
        const data = await res.json();
        const first = Array.isArray(data?.results) ? data.results[0] : null;
        if (first?.formatted_address) {
          const premise = first.address_components?.find((c) =>
            c.types?.some((t) => ["premise", "point_of_interest", "establishment", "sublocality_level_1", "neighborhood"].includes(t))
          );
          return {
            title: premise?.long_name || first.formatted_address.split(",")[0] || "Pinned Location",
            formattedAddress: first.formatted_address,
          };
        }
      }
    } catch {
      // fall through to Nominatim
    }
  }

  // 3. Fallback to OpenStreetMap Nominatim reverse geocoding
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(nLat)}&lon=${encodeURIComponent(nLng)}`,
      { headers: { Accept: "application/json" } }
    );
    if (nomRes.ok) {
      const nomData = await nomRes.json();
      if (nomData?.display_name) {
        return {
          title: nomData.name || nomData.display_name.split(",")[0] || "Pinned Location",
          formattedAddress: nomData.display_name,
        };
      }
    }
  } catch {
    // ignore
  }

  return null;
}
