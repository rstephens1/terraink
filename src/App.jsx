import { useEffect, useMemo, useRef, useState } from "react";
import FooterNote from "./components/footer/FooterNote";
import InfoPanel from "./components/info/InfoPanel";
import AppHeader from "./components/layout/AppHeader";
import PreviewPanel from "./components/preview/PreviewPanel";
import SettingsPanel from "./components/settings/SettingsPanel";
import {
  CM_PER_INCH,
  CONTACT_EMAIL,
  DEFAULT_FORM,
  LAYOUT_MATCH_TOLERANCE_CM,
  LEGAL_NOTICE_URL,
  MAX_POSTER_CM,
  MIN_POSTER_CM,
  PRIVACY_URL,
  REPO_API_URL,
  REPO_URL,
  FONT_OPTIONS,
} from "./constants/appConfig";
import { useRepoStars } from "./hooks/useRepoStars";
import {
  formatLayoutCm,
  getLayoutOption,
  layoutGroups,
} from "./lib/layouts";
import { fetchMapData } from "./lib/osm";
import { renderPoster } from "./lib/posterRenderer";
import { getTheme, themeOptions } from "./lib/themes";
import {
  computeBoundsFromPlaces,
  computeCenterFromPlaces,
  expandBounds,
  filterRowsByDate,
  getAvailableDates,
  groupRowsByPlace,
  loadFoodRows,
} from "./lib/foodData";
import {
  hasRenderableFeatures,
  mergeMapDataCollections,
  splitBounds,
} from "./lib/mapData";
import {
  createPdfBlobFromCanvas,
  createPosterFilename,
  triggerDownloadBlob,
} from "./utils/download";
import { ensureGoogleFont } from "./utils/font";
import {
  normalizePosterSizeValue,
  resolveLayoutIdForSize,
} from "./utils/layoutSelection";
import { clamp, parseNumericInput } from "./utils/number";

const BASE_CITY_FALLBACK = "50/50 Club";

const EMPTY_MAP_DATA = {
  roads: [],
  waterPolygons: [],
  parkPolygons: [],
  buildingPolygons: [],
};

async function fetchBasemapWithFallback(posterBounds, fetchBounds) {
  const attemptErrors = [];

  try {
    const wideData = await fetchMapData(fetchBounds, {
      buildingBounds: posterBounds,
    });
    if (hasRenderableFeatures(wideData)) {
      return wideData;
    }
    attemptErrors.push("wide fetch returned no features");
  } catch (error) {
    const message = error instanceof Error ? error.message : "wide fetch failed";
    attemptErrors.push(message);
  }

  try {
    const focusedData = await fetchMapData(posterBounds, {
      buildingBounds: posterBounds,
    });
    if (hasRenderableFeatures(focusedData)) {
      return focusedData;
    }
    attemptErrors.push("focused fetch returned no features");
  } catch (error) {
    const message = error instanceof Error ? error.message : "focused fetch failed";
    attemptErrors.push(message);
  }

  const tiles = splitBounds(posterBounds, 2, 2);
  const tileLayers = [];
  for (const tile of tiles) {
    try {
      const tileData = await fetchMapData(tile, {
        buildingBounds: tile,
      });
      if (hasRenderableFeatures(tileData)) {
        tileLayers.push(tileData);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "tile fetch failed";
      attemptErrors.push(message);
    }
  }

  const merged = mergeMapDataCollections(tileLayers);
  if (hasRenderableFeatures(merged)) {
    return merged;
  }

  throw new Error(`Basemap unavailable (${attemptErrors.join("; ")})`);
}

export default function App() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [customColors, setCustomColors] = useState({});
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [allRows, setAllRows] = useState([]);
  const [availableDates, setAvailableDates] = useState([]);
  const [isLoadingDates, setIsLoadingDates] = useState(true);

  const canvasRef = useRef(null);
  const renderCacheRef = useRef(null);

  const selectedTheme = useMemo(() => getTheme(form.theme), [form.theme]);
  const effectiveTheme = useMemo(() => {
    if (Object.keys(customColors).length === 0) {
      return selectedTheme;
    }
    return { ...selectedTheme, ...customColors };
  }, [selectedTheme, customColors]);

  const { repoStars, repoStarsLoading } = useRepoStars(REPO_API_URL);

  const contactEmail = String(CONTACT_EMAIL ?? "").trim();
  const legalNoticeUrl = String(LEGAL_NOTICE_URL ?? "").trim();
  const privacyUrl = String(PRIVACY_URL ?? "").trim();
  const hasFooterLinks = Boolean(contactEmail || legalNoticeUrl || privacyUrl);

  useEffect(() => {
    let cancelled = false;

    async function initRows() {
      setIsLoadingDates(true);
      try {
        const rows = await loadFoodRows();
        if (cancelled) {
          return;
        }

        const dates = getAvailableDates(rows);
        setAllRows(rows);
        setAvailableDates(dates);

        if (dates.length > 0) {
          setForm((prev) => ({
            ...prev,
            selectedDate: prev.selectedDate || dates[dates.length - 1],
          }));
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error ? loadError.message : "Unable to load data.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingDates(false);
        }
      }
    }

    initRows();

    return () => {
      cancelled = true;
    };
  }, []);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    if (name === "showPosterText" && type === "checkbox") {
      setForm((prev) => ({
        ...prev,
        showPosterText: checked,
      }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  function handleNumericFieldBlur(event) {
    const { name, value } = event.target;
    const trimmed = String(value ?? "").trim();
    if (!trimmed) {
      return;
    }

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return;
    }

    if (name === "width" || name === "height") {
      const normalizedChangedValue = clamp(parsed, MIN_POSTER_CM, MAX_POSTER_CM);
      setForm((prev) => {
        const nextWidth = normalizePosterSizeValue(
          name === "width" ? normalizedChangedValue : prev.width,
          normalizedChangedValue,
          MIN_POSTER_CM,
          MAX_POSTER_CM,
        );
        const nextHeight = normalizePosterSizeValue(
          name === "height" ? normalizedChangedValue : prev.height,
          normalizedChangedValue,
          MIN_POSTER_CM,
          MAX_POSTER_CM,
        );

        return {
          ...prev,
          width: formatLayoutCm(nextWidth),
          height: formatLayoutCm(nextHeight),
          layout: resolveLayoutIdForSize(
            nextWidth,
            nextHeight,
            prev.layout,
            LAYOUT_MATCH_TOLERANCE_CM,
          ),
        };
      });
    }
  }

  function handleThemeChange(themeId) {
    setCustomColors({});
    setForm((prev) => ({
      ...prev,
      theme: themeId,
    }));
  }

  function handleColorChange(key, value) {
    setCustomColors((prev) => ({ ...prev, [key]: value }));
  }

  function handleResetColors() {
    setCustomColors({});
  }

  function handleLayoutChange(layoutId) {
    const layoutOption = getLayoutOption(layoutId);
    if (!layoutOption) {
      return;
    }

    setForm((prev) => ({
      ...prev,
      layout: layoutOption.id,
      width: formatLayoutCm(layoutOption.widthCm),
      height: formatLayoutCm(layoutOption.heightCm),
    }));
  }

  function resolveTypography(renderCache) {
    return {
      displayCity: form.displayCity.trim() || renderCache.baseCity,
      displayCountry: form.displayCountry.trim() || renderCache.baseCountry,
      fontFamily: form.fontFamily.trim(),
      showPosterText: form.showPosterText !== false,
    };
  }

  function renderWithCachedMap(theme, typographyOverride = null) {
    const renderCache = renderCacheRef.current;
    const canvas = canvasRef.current;
    if (!renderCache || !canvas) {
      return null;
    }

    const typography = typographyOverride ?? resolveTypography(renderCache);

    return renderPoster(canvas, {
      theme,
      mapData: renderCache.mapData,
      bounds: renderCache.bounds,
      center: renderCache.center,
      widthInches: renderCache.widthInches,
      heightInches: renderCache.heightInches,
      displayCity: typography.displayCity,
      displayCountry: typography.displayCountry,
      fontFamily: typography.fontFamily,
      showPosterText: typography.showPosterText,
      visitPoints: renderCache.visitPoints,
    });
  }

  async function runProgressTask(startPercent, endPercent, message, task) {
    const safeStart = clamp(Math.round(startPercent), 0, 100);
    const safeEnd = clamp(Math.round(endPercent), safeStart, 100);
    setStatus(message);
    setGenerationProgress((prev) => Math.max(prev, safeStart));

    let current = safeStart;
    const maxWhileRunning = Math.max(safeStart, safeEnd - 2);
    const stepSize = Math.max(1, Math.round((safeEnd - safeStart) / 8));
    const timerId = window.setInterval(() => {
      current = Math.min(current + stepSize, maxWhileRunning);
      setGenerationProgress((prev) => Math.max(prev, current));
    }, 250);

    try {
      return await task();
    } finally {
      window.clearInterval(timerId);
      setGenerationProgress((prev) => Math.max(prev, safeEnd));
    }
  }

  useEffect(() => {
    const renderCache = renderCacheRef.current;
    if (!renderCache) {
      return;
    }

    const typography = resolveTypography(renderCache);
    let cancelled = false;

    async function rerenderPreview() {
      const size = renderWithCachedMap(effectiveTheme, typography);
      if (!size) {
        return;
      }

      setResult((prev) => (prev ? { ...prev, size } : prev));

      if (!typography.showPosterText || !typography.fontFamily) {
        return;
      }

      await ensureGoogleFont(typography.fontFamily);
      if (cancelled) {
        return;
      }

      const refreshedSize = renderWithCachedMap(effectiveTheme, typography);
      if (!refreshedSize) {
        return;
      }

      setResult((prev) => (prev ? { ...prev, size: refreshedSize } : prev));
    }

    rerenderPreview();

    return () => {
      cancelled = true;
    };
  }, [
    effectiveTheme,
    form.displayCity,
    form.displayCountry,
    form.fontFamily,
    form.showPosterText,
  ]);

  async function handleGenerate(event) {
    event.preventDefault();
    setError("");
    setStatus("");
    setResult(null);
    setGenerationProgress(0);
    setIsGenerating(true);

    try {
      setStatus("Validating input...");
      setGenerationProgress(8);

      if (allRows.length === 0) {
        throw new Error("Food map data is not loaded yet.");
      }

      const selectedDate = form.selectedDate.trim();
      if (!selectedDate) {
        throw new Error("Select a date first.");
      }

      const widthCm = clamp(
        parseNumericInput("Width", form.width),
        MIN_POSTER_CM,
        MAX_POSTER_CM,
      );
      const heightCm = clamp(
        parseNumericInput("Height", form.height),
        MIN_POSTER_CM,
        MAX_POSTER_CM,
      );
      const widthInches = widthCm / CM_PER_INCH;
      const heightInches = heightCm / CM_PER_INCH;

      const filteredRows = await runProgressTask(12, 24, "Filtering date window...", () =>
        Promise.resolve(filterRowsByDate(allRows, selectedDate)),
      );

      if (filteredRows.length === 0) {
        throw new Error("No locations exist for the selected date.");
      }

      const groupedPlaces = groupRowsByPlace(filteredRows);
      if (groupedPlaces.length === 0) {
        throw new Error("No unique places exist for the selected date.");
      }

      const posterBounds = computeBoundsFromPlaces(groupedPlaces, 0.12);
      const fetchBounds = expandBounds(posterBounds, 1.35);
      const center = computeCenterFromPlaces(groupedPlaces);

      let mapData = EMPTY_MAP_DATA;
      try {
        mapData = await runProgressTask(
          30,
          72,
          "Loading OpenStreetMap features...",
          () => fetchBasemapWithFallback(posterBounds, fetchBounds),
        );
      } catch (fetchError) {
        const message = fetchError instanceof Error ? fetchError.message : "Failed to load map";
        setStatus(`Basemap unavailable (${message}). Rendering points only...`);
        setGenerationProgress((prev) => Math.max(prev, 72));
      }

      const fontFamily = form.fontFamily.trim();
      const showPosterText = form.showPosterText !== false;

      if (showPosterText && fontFamily) {
        await runProgressTask(74, 84, "Loading typography...", () =>
          ensureGoogleFont(fontFamily),
        );
      } else {
        setGenerationProgress((prev) => Math.max(prev, 84));
      }

      const visitPoints = groupedPlaces.map((place) => ({
        lat: place.lat,
        lon: place.lon,
        visits: place.visits,
      }));

      const baseCity = BASE_CITY_FALLBACK;
      const baseCountry = `As of ${selectedDate}`;

      renderCacheRef.current = {
        mapData,
        bounds: posterBounds,
        center,
        widthInches,
        heightInches,
        baseCity,
        baseCountry,
        visitPoints,
      };

      setStatus("Rendering poster...");
      setGenerationProgress((prev) => Math.max(prev, 90));
      const size = renderWithCachedMap(effectiveTheme, {
        displayCity: form.displayCity.trim() || baseCity,
        displayCountry: form.displayCountry.trim() || baseCountry,
        fontFamily,
        showPosterText,
      });

      if (!size) {
        throw new Error("Canvas is not available.");
      }

      setResult({
        size,
        center,
        roads: mapData.roads.length,
        water: mapData.waterPolygons.length,
        parks: mapData.parkPolygons.length,
        buildings: mapData.buildingPolygons.length,
        widthCm,
        heightCm,
        selectedDate,
        uniquePlaces: groupedPlaces.length,
        totalVisits: filteredRows.length,
      });
      setGenerationProgress(100);
      setStatus("Poster ready.");
    } catch (generateError) {
      const message =
        generateError instanceof Error ? generateError.message : "Unexpected error";
      setError(message);
      setGenerationProgress(0);
      setStatus("");
    } finally {
      setIsGenerating(false);
    }
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas || !result) {
      return;
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        return;
      }
      const filename = createPosterFilename(
        `${form.displayCity || BASE_CITY_FALLBACK}-${result.selectedDate}`,
        form.theme,
        "png",
      );
      triggerDownloadBlob(blob, filename);
    }, "image/png");
  }

  function handleDownloadPdf() {
    const canvas = canvasRef.current;
    if (!canvas || !result) {
      return;
    }

    const pdfBlob = createPdfBlobFromCanvas(canvas, {
      widthCm: Number(form.width),
      heightCm: Number(form.height),
    });
    const filename = createPosterFilename(
      `${form.displayCity || BASE_CITY_FALLBACK}-${result.selectedDate}`,
      form.theme,
      "pdf",
    );
    triggerDownloadBlob(pdfBlob, filename);
  }

  return (
    <div className="app-shell">
      <AppHeader />

      <main className="app-grid">
        <SettingsPanel
          form={form}
          onSubmit={handleGenerate}
          onChange={handleChange}
          onNumericFieldBlur={handleNumericFieldBlur}
          onThemeChange={handleThemeChange}
          onLayoutChange={handleLayoutChange}
          selectedTheme={selectedTheme}
          themeOptions={themeOptions}
          layoutGroups={layoutGroups}
          minPosterCm={MIN_POSTER_CM}
          maxPosterCm={MAX_POSTER_CM}
          fontOptions={FONT_OPTIONS}
          isGenerating={isGenerating}
          generationProgress={generationProgress}
          onDownloadPng={handleDownloadPng}
          onDownloadPdf={handleDownloadPdf}
          hasResult={Boolean(result)}
          status={status}
          error={error}
          availableDates={availableDates}
          isLoadingDates={isLoadingDates}
          customColors={customColors}
          onColorChange={handleColorChange}
          onResetColors={handleResetColors}
        />

        <PreviewPanel
          canvasRef={canvasRef}
          selectedTheme={selectedTheme}
          isGenerating={isGenerating}
          status={status}
          generationProgress={generationProgress}
          result={result}
        />

        <InfoPanel
          result={result}
          repoUrl={REPO_URL}
          repoStars={repoStars}
          repoStarsLoading={repoStarsLoading}
          contactEmail={contactEmail}
          legalNoticeUrl={legalNoticeUrl}
          privacyUrl={privacyUrl}
          hasFooterLinks={hasFooterLinks}
        />
      </main>

      <FooterNote />
    </div>
  );
}
