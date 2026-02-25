const DATA_URL = "/data/food-map-data.json";

const MIN_SPAN_DEGREES = 0.03;
const DEFAULT_PADDING_RATIO = 0.15;

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function normalizeRow(row) {
  if (!row || typeof row !== "object") {
    return null;
  }

  const date = String(row.date ?? "").trim();
  const placeId = String(row.place_id ?? "").trim();
  const placeName = String(row.place_name ?? "").trim();
  const lat = Number(row.lat);
  const lon = Number(row.lon);

  if (!date || !placeId || !placeName) {
    return null;
  }

  if (!isFiniteNumber(lat) || !isFiniteNumber(lon)) {
    return null;
  }

  return {
    date,
    place_id: placeId,
    place_name: placeName,
    lat,
    lon,
    google_maps_url: String(row.google_maps_url ?? "").trim(),
  };
}

export async function loadFoodRows(url = DATA_URL) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Unable to load food map data (${response.status})`);
  }

  const payload = await response.json();
  const rows = Array.isArray(payload?.rows) ? payload.rows : [];
  const normalizedRows = rows.map(normalizeRow).filter(Boolean);

  if (normalizedRows.length === 0) {
    throw new Error("No valid rows found in food map data.");
  }

  normalizedRows.sort((a, b) => a.date.localeCompare(b.date));
  return normalizedRows;
}

export function getAvailableDates(rows) {
  if (!Array.isArray(rows)) {
    return [];
  }

  return [...new Set(rows.map((row) => String(row.date ?? "").trim()).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b),
  );
}

export function filterRowsByDate(rows, selectedDate) {
  if (!Array.isArray(rows)) {
    return [];
  }

  const normalizedDate = String(selectedDate ?? "").trim();
  if (!normalizedDate) {
    return [...rows];
  }

  return rows.filter((row) => String(row.date ?? "") <= normalizedDate);
}

export function groupRowsByPlace(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return [];
  }

  const byPlace = new Map();
  for (const row of rows) {
    const placeId = String(row.place_id ?? "").trim();
    if (!placeId) {
      continue;
    }

    const existing = byPlace.get(placeId);
    if (existing) {
      existing.dates.push(row.date);
      existing.visits += 1;
      existing.lat_sum += Number(row.lat);
      existing.lon_sum += Number(row.lon);
      existing.row_count += 1;
      continue;
    }

    byPlace.set(placeId, {
      place_id: placeId,
      place_name: String(row.place_name ?? "").trim() || placeId,
      dates: [row.date],
      visits: 1,
      lat_sum: Number(row.lat),
      lon_sum: Number(row.lon),
      row_count: 1,
      maps_url: String(row.google_maps_url ?? "").trim(),
    });
  }

  return [...byPlace.values()]
    .map((item) => {
      const dates = [...item.dates].sort((a, b) => a.localeCompare(b));
      const count = Math.max(item.row_count, 1);
      return {
        place_id: item.place_id,
        place_name: item.place_name,
        dates,
        first_date: dates[0],
        last_date: dates[dates.length - 1],
        visits: item.visits,
        lat: item.lat_sum / count,
        lon: item.lon_sum / count,
        maps_url: item.maps_url,
      };
    })
    .sort((a, b) => a.place_name.localeCompare(b.place_name));
}

function ensureMinimumSpan(min, max, minimumSpan) {
  const span = max - min;
  if (span >= minimumSpan) {
    return [min, max];
  }

  const center = (min + max) / 2;
  const half = minimumSpan / 2;
  return [center - half, center + half];
}

export function computeBoundsFromPlaces(
  places,
  paddingRatio = DEFAULT_PADDING_RATIO,
  minimumSpan = MIN_SPAN_DEGREES,
) {
  if (!Array.isArray(places) || places.length === 0) {
    throw new Error("No places found for selected date.");
  }

  let south = Number.POSITIVE_INFINITY;
  let north = Number.NEGATIVE_INFINITY;
  let west = Number.POSITIVE_INFINITY;
  let east = Number.NEGATIVE_INFINITY;

  for (const place of places) {
    const lat = Number(place.lat);
    const lon = Number(place.lon);
    if (!isFiniteNumber(lat) || !isFiniteNumber(lon)) {
      continue;
    }
    if (lat < south) south = lat;
    if (lat > north) north = lat;
    if (lon < west) west = lon;
    if (lon > east) east = lon;
  }

  if (
    !Number.isFinite(south) ||
    !Number.isFinite(north) ||
    !Number.isFinite(west) ||
    !Number.isFinite(east)
  ) {
    throw new Error("No valid coordinates found for selected date.");
  }

  let latSpan = north - south;
  let lonSpan = east - west;
  const safePadding = Math.max(0, Number(paddingRatio) || 0);

  [south, north] = ensureMinimumSpan(south, north, minimumSpan);
  [west, east] = ensureMinimumSpan(west, east, minimumSpan);

  latSpan = north - south;
  lonSpan = east - west;

  const latPadding = latSpan * safePadding;
  const lonPadding = lonSpan * safePadding;

  return {
    south: south - latPadding,
    north: north + latPadding,
    west: west - lonPadding,
    east: east + lonPadding,
  };
}

export function expandBounds(bounds, factor = 1.35) {
  const safeFactor = Math.max(1, Number(factor) || 1);
  const latSpan = bounds.north - bounds.south;
  const lonSpan = bounds.east - bounds.west;
  const centerLat = (bounds.south + bounds.north) / 2;
  const centerLon = (bounds.west + bounds.east) / 2;
  const halfLat = (latSpan * safeFactor) / 2;
  const halfLon = (lonSpan * safeFactor) / 2;

  return {
    south: centerLat - halfLat,
    north: centerLat + halfLat,
    west: centerLon - halfLon,
    east: centerLon + halfLon,
  };
}

export function computeCenterFromPlaces(places) {
  if (!Array.isArray(places) || places.length === 0) {
    throw new Error("No places found for selected date.");
  }

  let latSum = 0;
  let lonSum = 0;
  let count = 0;

  for (const place of places) {
    const lat = Number(place.lat);
    const lon = Number(place.lon);
    if (!isFiniteNumber(lat) || !isFiniteNumber(lon)) {
      continue;
    }
    latSum += lat;
    lonSum += lon;
    count += 1;
  }

  if (count === 0) {
    throw new Error("No valid coordinates found for selected date.");
  }

  return {
    lat: latSum / count,
    lon: lonSum / count,
  };
}
