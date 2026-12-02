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
