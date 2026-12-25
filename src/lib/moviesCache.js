import { compareValues } from "./utils";

const MOVIES_CACHE_KEY = "pidr-movies-cache-v1";

export function parseMovieIdFromHash() {
  if (typeof window === "undefined") return null;
  const match = window.location.hash.match(/^#\/movie\/([^/?#]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function parseProfileIdFromHash() {
  if (typeof window === "undefined") return null;
  if (window.location.hash === "#/profile" || window.location.hash === "#/profile/") {
    return "me";
  }
  const match = window.location.hash.match(/^#\/profile\/([^/?#]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function parsePersonIdFromHash() {
  if (typeof window === "undefined") return null;
  const match = window.location.hash.match(/^#\/person\/([^/?#]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function parseTmdbMovieIdFromHash() {
  if (typeof window === "undefined") return null;
  const match = window.location.hash.match(/^#\/tmdb\/([^/?#]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function parseTabFromHash() {
  if (typeof window === "undefined") return "home";
  const hash = window.location.hash || "";
  if (hash === "#/ratings" || hash === "#/ratings/") return "ratings";
  if (hash === "#/watched" || hash === "#/watched/") return "watched";
  if (hash === "#/planned" || hash === "#/planned/") return "planned";
  return "home";
}

export function buildTabHash(tab) {
  if (tab === "ratings") return "#/ratings";
  if (tab === "watched") return "#/watched";
  if (tab === "planned") return "#/planned";
  return "#/";
}

const VALID_PRESETS = ["trending", "new", "upcoming", "people", "members"];

const DEFAULT_SEARCH_ROUTE = {
  open: false,
  query: "",
  genreId: "",
  preset: "",
  year: "",
  scope: "all",
  status: "all",
  sort: "relevance",
  discoverSort: "popularity.desc"
};

export function parseSearchRouteFromHash() {
  if (typeof window === "undefined") return { ...DEFAULT_SEARCH_ROUTE };
  const hash = window.location.hash || "";
  if (hash === "#/search" || hash === "#/search/") {
    return { ...DEFAULT_SEARCH_ROUTE, open: true };
  }
  const match = hash.match(/^#\/search\/?\?(.*)$/);
  if (!match) return { ...DEFAULT_SEARCH_ROUTE };

  const params = new URLSearchParams(match[1]);
  const rawScope = params.get("scope") || "all";
  const rawStatus = params.get("status") || "all";
  const rawSort = params.get("sort") || "relevance";
  const rawDiscoverSort = params.get("dsort") || "popularity.desc";
  const rawPreset = params.get("preset") || "";

  return {
    open: true,
    query: params.get("q") || "",
    genreId: String(params.get("genre") || "").replace(/\D+/g, ""),
    preset: VALID_PRESETS.includes(rawPreset) ? rawPreset : "",
    year: String(params.get("year") || "").replace(/\D+/g, "").slice(0, 4),
    scope: ["all", "club", "tmdb", "people"].includes(rawScope) ? rawScope : "all",
    status: ["all", "watched", "planned"].includes(rawStatus) ? rawStatus : "all",
    sort: ["relevance", "rating", "year", "title"].includes(rawSort) ? rawSort : "relevance",
    discoverSort: ["popularity.desc", "vote_average.desc", "primary_release_date.desc"].includes(rawDiscoverSort)
      ? rawDiscoverSort
      : "popularity.desc"
  };
}

export function buildSearchHash({
  query = "",
  genreId = "",
  preset = "",
  year = "",
  scope = "all",
  status = "all",
  sort = "relevance",
  discoverSort = "popularity.desc"
} = {}) {
  const params = new URLSearchParams();
  const cleanQuery = String(query || "").trim();
  const cleanGenre = String(genreId || "").replace(/\D+/g, "");
  const cleanYear = String(year || "").replace(/\D+/g, "").slice(0, 4);

  if (cleanQuery) params.set("q", cleanQuery);
  if (cleanGenre) params.set("genre", cleanGenre);
  if (preset && VALID_PRESETS.includes(preset)) params.set("preset", preset);
  if (cleanYear.length === 4) params.set("year", cleanYear);
  if (scope && scope !== "all") params.set("scope", scope);
  if (status && status !== "all") params.set("status", status);
  if (sort && sort !== "relevance") params.set("sort", sort);
  if (discoverSort && discoverSort !== "popularity.desc") params.set("dsort", discoverSort);

  const qs = params.toString();
  return qs ? `#/search?${qs}` : "#/search";
}

export function loadMoviesFromCache() {
  try {
    const raw = localStorage.getItem(MOVIES_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((movie) => ({
        id: String(movie.id || ""),
        title: String(movie.title || ""),
        originalTitle: String(movie.originalTitle || ""),
        tmdbId: String(movie.tmdbId || ""),
        status: movie.status === "planned" ? "planned" : "watched",
        createdBy: String(movie.createdBy || ""),
        createdByLabel: String(movie.createdByLabel || ""),
        year: String(movie.year || ""),
        watchedOn: String(movie.watchedOn || ""),
        genre: String(movie.genre || ""),
        director: String(movie.director || ""),
        runtime: String(movie.runtime || ""),
        poster: String(movie.poster || ""),
        notes: String(movie.notes || ""),
        createdAt: movie.createdAt || null,
        ratings: movie.ratings && typeof movie.ratings === "object" ? movie.ratings : {},
        userRatings: movie.userRatings && typeof movie.userRatings === "object" ? movie.userRatings : {},
        userReviews: movie.userReviews && typeof movie.userReviews === "object" ? movie.userReviews : {}
      }))
      .filter((movie) => movie.id && movie.title)
      .sort((left, right) => compareValues(left.watchedOn || "", right.watchedOn || ""));
  } catch {
    return [];
  }
}

export function saveMoviesToCache(movies) {
  try {
    localStorage.setItem(MOVIES_CACHE_KEY, JSON.stringify(movies));
  } catch {
    // ignore storage errors
  }
}
