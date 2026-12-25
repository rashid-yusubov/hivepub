export const TMDB_API_BASE = "https://api.themoviedb.org/3";
export const TMDB_IMAGE_ROOT = "https://image.tmdb.org/t/p";
const RECENT_LOOKUPS_KEY = "pidr-recent-lookups-v1";

function looksLikeTmdbReadAccessToken(token) {
  return typeof token === "string" && token.startsWith("eyJ") && token.includes(".");
}

export function normalizeTmdbProxyHost(rawHost) {
  const value = String(rawHost || "").trim();
  if (!value) {
    return "";
  }

  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;

  try {
    const normalized = new URL(withProtocol);
    normalized.hash = "";
    normalized.search = "";
    normalized.pathname = normalized.pathname.replace(/\/+$/, "");
    return normalized.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

function buildTmdbProxyUrl(url, proxyHost) {
  const proxyBase = normalizeTmdbProxyHost(proxyHost);
  if (!proxyBase) {
    return null;
  }

  const proxyUrl = new URL(proxyBase);
  const requestUrl = new URL(url.toString());
  const basePath = proxyUrl.pathname.replace(/\/+$/, "");
  const requestPath = requestUrl.pathname.startsWith("/") ? requestUrl.pathname : `/${requestUrl.pathname}`;

  proxyUrl.pathname = `${basePath}${requestPath}`;
  proxyUrl.search = requestUrl.search;
  return proxyUrl;
}

export function getTmdbImageUrl(path, settings, sizeOverride = "") {
  const posterSize = sizeOverride || settings?.tmdbPosterSize || "w500";
  const imageUrl = new URL(`${TMDB_IMAGE_ROOT}/${posterSize}${path}`);
  const hasProxy = Boolean(normalizeTmdbProxyHost(settings?.tmdbProxyHost));
  const shouldUseProxy = hasProxy && (settings?.tmdbUseProxy || settings?.tmdbAutoProxy || settings?.tmdbLastProxyUsed);

  if (shouldUseProxy) {
    const proxiedUrl = buildTmdbProxyUrl(imageUrl, settings.tmdbProxyHost);
    if (proxiedUrl) {
      return proxiedUrl.toString();
    }
  }

  return imageUrl.toString();
}

export function resolveTmdbPosterUrl(rawUrl, settings) {
  const value = String(rawUrl || "").trim();
  if (!value) {
    return "";
  }

  try {
    const url = new URL(value);
    const isTmdbImage = /(^|\.)image\.tmdb\.org$/i.test(url.hostname);
    if (!isTmdbImage) {
      return value;
    }

    const hasProxy = Boolean(normalizeTmdbProxyHost(settings?.tmdbProxyHost));
    const shouldUseProxy = hasProxy && (settings?.tmdbUseProxy || settings?.tmdbAutoProxy || settings?.tmdbLastProxyUsed);
    if (!shouldUseProxy) {
      return value;
    }

    const proxiedUrl = buildTmdbProxyUrl(url, settings.tmdbProxyHost);
    return proxiedUrl ? proxiedUrl.toString() : value;
  } catch {
    return value;
  }
}

async function fetchTmdbJson(url, settings, onProxyUsed) {
  const hasProxy = Boolean(normalizeTmdbProxyHost(settings.tmdbProxyHost));
  if (settings.tmdbUseProxy && !hasProxy) {
    throw new Error("Включено проксирование TMDB, но не указан API / прокси домен.");
  }

  const buildRequest = (useProxy) => {
    const requestUrl = new URL(url.toString());
    const headers = { Accept: "application/json" };

    if (looksLikeTmdbReadAccessToken(settings.tmdbToken)) {
      headers.Authorization = `Bearer ${settings.tmdbToken}`;
    } else {
      requestUrl.searchParams.set("api_key", settings.tmdbToken);
    }

    if (!useProxy) {
      return { requestUrl, headers, usedProxy: false };
    }

    const proxiedUrl = buildTmdbProxyUrl(requestUrl, settings.tmdbProxyHost);
    if (!proxiedUrl) {
      throw new Error("Для проксирования TMDB укажите API / прокси домен в настройках.");
    }

    return { requestUrl: proxiedUrl, headers, usedProxy: true };
  };

  const forceProxy = settings.tmdbUseProxy && hasProxy;
  const canAutoProxy = !forceProxy && settings.tmdbAutoProxy && hasProxy;
  let request = buildRequest(forceProxy);
  let response;

  try {
    response = await fetch(request.requestUrl, { headers: request.headers });
    onProxyUsed?.(request.usedProxy);
  } catch {
    if (canAutoProxy) {
      try {
        request = buildRequest(true);
        response = await fetch(request.requestUrl, { headers: request.headers });
        onProxyUsed?.(request.usedProxy);
      } catch {
        throw new Error("Не удалось подключиться к TMDB ни напрямую, ни через прокси.");
      }
    } else {
      throw new Error("Не удалось подключиться к TMDB. Проверьте интернет и настройки TMDB.");
    }
  }

  if (!response.ok && canAutoProxy && !request.usedProxy && response.status !== 401 && response.status !== 404) {
    try {
      request = buildRequest(true);
      response = await fetch(request.requestUrl, { headers: request.headers });
      onProxyUsed?.(request.usedProxy);
    } catch {
      // keep previous response
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("TMDB отклонил токен. Проверьте ключ в настройках.");
    }
    if (response.status === 404) {
      throw new Error("TMDB endpoint не найден. Проверьте настройки TMDB.");
    }
    throw new Error("TMDB сейчас недоступен. Попробуйте ещё раз.");
  }

  return response.json();
}

export async function searchTmdbMovies(query, settings, onProxyUsed) {
  const url = new URL(`${TMDB_API_BASE}/search/movie`);
  url.searchParams.set("query", query);
  url.searchParams.set("language", settings.tmdbLanguage || "ru-RU");
  url.searchParams.set("include_adult", "false");
  url.searchParams.set("page", "1");

  const data = await fetchTmdbJson(url, settings, onProxyUsed);
  const results = Array.isArray(data.results) ? data.results : [];

  return results
    .filter((movie) => movie && movie.id)
    .map((movie) => ({
      id: movie.id,
      title: movie.title || movie.original_title || "Без названия",
      year: movie.release_date ? movie.release_date.slice(0, 4) : "",
      overview: movie.overview || "",
      poster: movie.poster_path ? getTmdbImageUrl(movie.poster_path, settings) : "",
      rating: Number(movie.vote_average || 0)
    }));
}

export async function searchTmdbMoviesPaged(query, settings, { page = 1, year = "" } = {}, onProxyUsed) {
  const url = new URL(`${TMDB_API_BASE}/search/movie`);
  url.searchParams.set("query", query);
  url.searchParams.set("language", settings.tmdbLanguage || "ru-RU");
  url.searchParams.set("include_adult", "false");
  url.searchParams.set("page", String(Math.max(1, Number(page) || 1)));
  const cleanYear = String(year || "").replace(/\D+/g, "").slice(0, 4);
  if (cleanYear.length === 4) {
    url.searchParams.set("primary_release_year", cleanYear);
  }

  const data = await fetchTmdbJson(url, settings, onProxyUsed);
  const raw = Array.isArray(data.results) ? data.results : [];

  const results = raw
    .filter((movie) => movie && movie.id)
    .map((movie) => ({
      id: String(movie.id),
      title: movie.title || movie.original_title || "Без названия",
      originalTitle: movie.original_title && movie.original_title !== movie.title ? movie.original_title : "",
      year: movie.release_date ? movie.release_date.slice(0, 4) : "",
      overview: movie.overview || "",
      poster: movie.poster_path ? getTmdbImageUrl(movie.poster_path, settings, "w342") : "",
      rating: Number(movie.vote_average || 0),
      voteCount: Number(movie.vote_count || 0),
      genreIds: Array.isArray(movie.genre_ids) ? movie.genre_ids : []
    }));

  return {
    results,
    page: Number(data.page || 1),
    totalPages: Math.min(500, Number(data.total_pages || 1)),
    totalResults: Number(data.total_results || results.length)
  };
}

export const TMDB_DISCOVER_GENRES = [
  { id: 878, name: "Фантастика", tone: "scifi" },
  { id: 53, name: "Триллер", tone: "thriller" },
  { id: 18, name: "Драма", tone: "drama" },
  { id: 35, name: "Комедия", tone: "comedy" },
  { id: 28, name: "Боевик", tone: "action" },
  { id: 27, name: "Ужасы", tone: "horror" },
  { id: 9648, name: "Детектив", tone: "mystery" },
  { id: 80, name: "Криминал", tone: "crime" },
  { id: 16, name: "Анимация", tone: "animation" },
  { id: 14, name: "Фэнтези", tone: "fantasy" },
  { id: 10749, name: "Мелодрама", tone: "romance" },
  { id: 99, name: "Документальное", tone: "doc" }
];

const TMDB_GENRE_BY_ID = new Map(TMDB_DISCOVER_GENRES.map((g) => [g.id, g.name]));

export function getTmdbGenreName(id) {
  return TMDB_GENRE_BY_ID.get(Number(id)) || "";
}

function normalizeTmdbMovieCard(movie, settings) {
  return {
    id: String(movie.id),
    title: movie.title || movie.original_title || "Без названия",
    originalTitle: movie.original_title && movie.original_title !== movie.title ? movie.original_title : "",
    year: movie.release_date ? movie.release_date.slice(0, 4) : "",
    overview: movie.overview || "",
    poster: movie.poster_path ? getTmdbImageUrl(movie.poster_path, settings, "w342") : "",
    rating: Number(movie.vote_average || 0),
    voteCount: Number(movie.vote_count || 0),
    genreIds: Array.isArray(movie.genre_ids) ? movie.genre_ids : []
  };
}

const trendingMoviesCache = new Map();

export async function fetchTmdbTrendingMovies(settings, onProxyUsed) {
  if (!settings?.tmdbToken) return [];
  const lang = settings.tmdbLanguage || "ru-RU";
  if (trendingMoviesCache.has(lang)) {
    return trendingMoviesCache.get(lang);
  }

  const url = new URL(`${TMDB_API_BASE}/trending/movie/week`);
  url.searchParams.set("language", lang);

  const data = await fetchTmdbJson(url, settings, onProxyUsed);
  const raw = Array.isArray(data.results) ? data.results : [];
  const results = raw
    .filter((movie) => movie && movie.id)
    .slice(0, 14)
    .map((movie) => normalizeTmdbMovieCard(movie, settings));

  if (results.length) {
    trendingMoviesCache.set(lang, results);
  }
  return results;
}

export async function discoverTmdbMovies(
  settings,
  { page = 1, genreId = "", year = "", sortBy = "popularity.desc" } = {},
  onProxyUsed
) {
  const url = new URL(`${TMDB_API_BASE}/discover/movie`);
  url.searchParams.set("language", settings.tmdbLanguage || "ru-RU");
  url.searchParams.set("include_adult", "false");
  url.searchParams.set("page", String(Math.max(1, Number(page) || 1)));
  url.searchParams.set("sort_by", sortBy || "popularity.desc");

  if (genreId) {
    url.searchParams.set("with_genres", String(genreId));
  }
  const cleanYear = String(year || "").replace(/\D+/g, "").slice(0, 4);
  if (cleanYear.length === 4) {
    url.searchParams.set("primary_release_year", cleanYear);
  }
  if (sortBy === "vote_average.desc") {
    url.searchParams.set("vote_count.gte", "200");
  } else if (sortBy === "primary_release_date.desc") {
    url.searchParams.set("vote_count.gte", "20");
  }

  const data = await fetchTmdbJson(url, settings, onProxyUsed);
  const raw = Array.isArray(data.results) ? data.results : [];
  const results = raw
    .filter((movie) => movie && movie.id)
    .map((movie) => normalizeTmdbMovieCard(movie, settings));

  return {
    results,
    page: Number(data.page || 1),
    totalPages: Math.min(500, Number(data.total_pages || 1)),
    totalResults: Number(data.total_results || results.length)
  };
}

export const SEARCH_QUICK_CATEGORIES = [
  { id: "trending", label: "В тренде" },
  { id: "new", label: "Новинки" },
  { id: "upcoming", label: "Скоро" },
  { id: "people", label: "Актёры" },
  { id: "members", label: "Участники" }
];

const QUICK_CATEGORY_BY_ID = new Map(SEARCH_QUICK_CATEGORIES.map((c) => [c.id, c.label]));

export function getQuickCategoryLabel(id) {
  return QUICK_CATEGORY_BY_ID.get(id) || "";
}

export async function fetchTmdbPopularPeople(settings, page = 1, onProxyUsed) {
  const safePage = Math.max(1, Number(page) || 1);
  const url = new URL(`${TMDB_API_BASE}/person/popular`);
  url.searchParams.set("language", settings.tmdbLanguage || "ru-RU");
  url.searchParams.set("page", String(safePage));

  const data = await fetchTmdbJson(url, settings, onProxyUsed);
  const raw = Array.isArray(data.results) ? data.results : [];
  const results = raw
    .filter((person) => person && person.id && person.name)
    .map((person) => ({
      id: String(person.id),
      name: person.name,
      department: person.known_for_department || "",
      profile: person.profile_path ? getTmdbImageUrl(person.profile_path, settings, "w185") : ""
    }));

  return {
    results,
    page: Number(data.page || 1),
    totalPages: Math.min(500, Number(data.total_pages || 1)),
    totalResults: Number(data.total_results || results.length)
  };
}

export async function fetchTmdbPresetMovies(presetId, settings, page = 1, onProxyUsed) {
  const safePage = Math.max(1, Number(page) || 1);
  const lang = settings.tmdbLanguage || "ru-RU";
  let url;

  switch (presetId) {
    case "trending":
      url = new URL(`${TMDB_API_BASE}/trending/movie/week`);
      url.searchParams.set("page", String(safePage));
      break;
    case "new":
      url = new URL(`${TMDB_API_BASE}/movie/now_playing`);
      url.searchParams.set("page", String(safePage));
      break;
    case "upcoming":
      url = new URL(`${TMDB_API_BASE}/movie/upcoming`);
      url.searchParams.set("page", String(safePage));
      break;
    default:
      return { results: [], page: 1, totalPages: 1, totalResults: 0 };
  }

  url.searchParams.set("language", lang);
  const data = await fetchTmdbJson(url, settings, onProxyUsed);
  const raw = Array.isArray(data.results) ? data.results : [];
  const results = raw
    .filter((movie) => movie && movie.id)
    .map((movie) => normalizeTmdbMovieCard(movie, settings));

  return {
    results,
    page: Number(data.page || 1),
    totalPages: Math.min(500, Number(data.total_pages || 1)),
    totalResults: Number(data.total_results || results.length)
  };
}

export async function fetchTmdbMoviePreview(movieId, settings, onProxyUsed) {
  if (!movieId || !settings?.tmdbToken) return null;
  const lang = settings.tmdbLanguage || "ru-RU";
  const url = new URL(`${TMDB_API_BASE}/movie/${movieId}`);
  url.searchParams.set("language", lang);
  url.searchParams.set("append_to_response", "credits,videos");
  url.searchParams.set("include_video_language", `${lang.split("-")[0]},en,null`);

  const movie = await fetchTmdbJson(url, settings, onProxyUsed);
  const genres = Array.isArray(movie.genres)
    ? movie.genres.map((g) => g?.name).filter(Boolean)
    : [];

  const directors = Array.isArray(movie.credits?.crew)
    ? movie.credits.crew
        .filter((p) => p?.job === "Director" && p?.name)
        .reduce((acc, p) => {
          if (!acc.some((d) => d.id === p.id)) {
            acc.push({
              id: p.id,
              name: p.name,
              profile: p.profile_path ? getTmdbImageUrl(p.profile_path, settings, "w185") : ""
            });
          }
          return acc;
        }, [])
    : [];

  const cast = Array.isArray(movie.credits?.cast)
    ? movie.credits.cast
        .filter((p) => p?.name)
        .slice(0, 10)
        .map((p) => ({
          id: p.id,
          name: p.name,
          character: p.character || "",
          profile: p.profile_path ? getTmdbImageUrl(p.profile_path, settings, "w185") : ""
        }))
    : [];

  const title = movie.title || movie.original_title || "";
  const originalTitle = movie.original_title && movie.original_title !== title
    ? movie.original_title
    : "";

  return {
    tmdbId: String(movie.id || movieId || ""),
    title,
    originalTitle,
    year: movie.release_date ? movie.release_date.slice(0, 4) : "",
    runtime: movie.runtime ? String(movie.runtime) : "",
    director: directors.map((d) => d.name).join(", "),
    directors,
    cast,
    tagline: movie.tagline || "",
    notes: movie.overview || "",
    genre: genres.join(", "),
    genres,
    rating: Number(movie.vote_average || 0),
    voteCount: Number(movie.vote_count || 0),
    poster: movie.poster_path ? getTmdbImageUrl(movie.poster_path, settings) : "",
    backdrop: movie.backdrop_path ? getTmdbImageUrl(movie.backdrop_path, settings, "w1280") : "",
    trailer: pickYouTubeTrailer(movie.videos?.results)
  };
}

export async function searchTmdbPeople(query, settings, onProxyUsed) {
  const url = new URL(`${TMDB_API_BASE}/search/person`);
  url.searchParams.set("query", query);
  url.searchParams.set("language", settings.tmdbLanguage || "ru-RU");
  url.searchParams.set("include_adult", "false");
  url.searchParams.set("page", "1");

  const data = await fetchTmdbJson(url, settings, onProxyUsed);
  const raw = Array.isArray(data.results) ? data.results : [];

  return raw
    .filter((person) => person && person.id && person.name)
    .slice(0, 12)
    .map((person) => {
      const knownFor = Array.isArray(person.known_for)
        ? person.known_for
            .map((item) => item?.title || item?.name || "")
            .filter(Boolean)
            .slice(0, 2)
            .join(", ")
        : "";
      return {
        id: String(person.id),
        name: person.name,
        department: person.known_for_department || "",
        profile: person.profile_path ? getTmdbImageUrl(person.profile_path, settings, "w185") : "",
        knownFor
      };
    });
}

const popularMoviesCache = new Map();

export async function fetchTmdbPopularMovies(settings, onProxyUsed) {
  if (!settings?.tmdbToken) return [];
  const lang = settings.tmdbLanguage || "ru-RU";
  if (popularMoviesCache.has(lang)) {
    return popularMoviesCache.get(lang);
  }

  const url = new URL(`${TMDB_API_BASE}/movie/popular`);
  url.searchParams.set("language", lang);
  url.searchParams.set("page", "1");

  const data = await fetchTmdbJson(url, settings, onProxyUsed);
  const raw = Array.isArray(data.results) ? data.results : [];

  const results = raw
    .filter((movie) => movie && movie.id)
    .slice(0, 12)
    .map((movie) => ({
      id: String(movie.id),
      title: movie.title || movie.original_title || "Без названия",
      originalTitle: movie.original_title && movie.original_title !== movie.title ? movie.original_title : "",
      year: movie.release_date ? movie.release_date.slice(0, 4) : "",
      overview: movie.overview || "",
      poster: movie.poster_path ? getTmdbImageUrl(movie.poster_path, settings, "w342") : "",
      rating: Number(movie.vote_average || 0)
    }));

  if (results.length) {
    popularMoviesCache.set(lang, results);
  }
  return results;
}

export async function searchTmdbMulti(query, settings, onProxyUsed) {
  const url = new URL(`${TMDB_API_BASE}/search/multi`);
  url.searchParams.set("query", query);
  url.searchParams.set("language", settings.tmdbLanguage || "ru-RU");
  url.searchParams.set("include_adult", "false");
  url.searchParams.set("page", "1");

  const data = await fetchTmdbJson(url, settings, onProxyUsed);
  const results = Array.isArray(data.results) ? data.results : [];

  const movies = results
    .filter((item) => item && item.id && item.media_type === "movie")
    .slice(0, 6)
    .map((movie) => ({
      id: String(movie.id),
      title: movie.title || movie.original_title || "Без названия",
      year: movie.release_date ? movie.release_date.slice(0, 4) : "",
      poster: movie.poster_path ? getTmdbImageUrl(movie.poster_path, settings, "w185") : ""
    }));

  const people = results
    .filter((item) => item && item.id && item.media_type === "person" && item.name)
    .slice(0, 5)
    .map((person) => ({
      id: String(person.id),
      name: person.name,
      department: person.known_for_department || "",
      profile: person.profile_path ? getTmdbImageUrl(person.profile_path, settings, "w185") : ""
    }));

  return { movies, people };
}

export async function fetchTmdbMovieDetails(movieId, settings, onProxyUsed) {
  const url = new URL(`${TMDB_API_BASE}/movie/${movieId}`);
  url.searchParams.set("language", settings.tmdbLanguage || "ru-RU");
  url.searchParams.set("append_to_response", "credits");

  const movie = await fetchTmdbJson(url, settings, onProxyUsed);

  let genres = Array.isArray(movie.genres)
    ? movie.genres.map((genre) => genre?.name).filter(Boolean)
    : [];

  if (!genres.length && Array.isArray(movie.genre_ids) && movie.genre_ids.length) {
    const genreUrl = new URL(`${TMDB_API_BASE}/genre/movie/list`);
    genreUrl.searchParams.set("language", settings.tmdbLanguage || "ru-RU");
    const genreData = await fetchTmdbJson(genreUrl, settings, onProxyUsed);
    const genreMap = new Map(
      (Array.isArray(genreData.genres) ? genreData.genres : [])
        .filter((g) => g && g.id && g.name)
        .map((g) => [g.id, g.name])
    );
    genres = movie.genre_ids.map((id) => genreMap.get(id)).filter(Boolean);
  }

  const directors = Array.isArray(movie.credits?.crew)
    ? movie.credits.crew
      .filter((person) => person?.job === "Director" && person?.name)
      .map((person) => person.name)
    : [];

  const title = movie.title || movie.original_title || "";
  const originalTitle = movie.original_title && movie.original_title !== title
    ? movie.original_title
    : "";

  return {
    tmdbId: String(movie.id || movieId || ""),
    title,
    originalTitle,
    year: movie.release_date ? movie.release_date.slice(0, 4) : "",
    runtime: movie.runtime ? String(movie.runtime) : "",
    director: [...new Set(directors)].join(", "),
    notes: movie.overview || "",
    poster: movie.poster_path ? getTmdbImageUrl(movie.poster_path, settings) : "",
    genre: genres.join(", ")
  };
}

function pickYouTubeTrailer(videos) {
  const list = Array.isArray(videos) ? videos : [];
  const yt = list.filter((v) => v?.site === "YouTube" && v?.key);
  if (!yt.length) return null;
  const preferred =
    yt.find((v) => v.type === "Trailer" && v.official) ||
    yt.find((v) => v.type === "Trailer") ||
    yt.find((v) => v.type === "Teaser") ||
    yt[0];
  return preferred ? { key: preferred.key, name: preferred.name || "Трейлер" } : null;
}

export async function fetchTmdbMoviePageExtras(movieId, settings, onProxyUsed) {
  if (!movieId || !settings?.tmdbToken) return null;
  const lang = settings.tmdbLanguage || "ru-RU";
  const url = new URL(`${TMDB_API_BASE}/movie/${movieId}`);
  url.searchParams.set("language", lang);
  url.searchParams.set("append_to_response", "credits,videos");
  url.searchParams.set("include_video_language", `${lang.split("-")[0]},en,null`);

  const movie = await fetchTmdbJson(url, settings, onProxyUsed);

  const cast = Array.isArray(movie.credits?.cast)
    ? movie.credits.cast
        .filter((person) => person && person.name)
        .slice(0, 60)
        .map((person) => ({
          id: person.id,
          name: person.name,
          character: person.character || "",
          profile: person.profile_path ? getTmdbImageUrl(person.profile_path, settings, "w185") : ""
        }))
    : [];

  const directorsMap = new Map();
  if (Array.isArray(movie.credits?.crew)) {
    for (const person of movie.credits.crew) {
      if (person && person.job === "Director" && person.name && !directorsMap.has(person.id)) {
        directorsMap.set(person.id, {
          id: person.id,
          name: person.name,
          profile: person.profile_path ? getTmdbImageUrl(person.profile_path, settings, "w185") : ""
        });
      }
    }
  }
  const directors = Array.from(directorsMap.values());

  const trailer = pickYouTubeTrailer(movie.videos?.results);

  return {
    backdrop: movie.backdrop_path ? getTmdbImageUrl(movie.backdrop_path, settings, "w1280") : "",
    tagline: movie.tagline || "",
    voteAverage: Number(movie.vote_average || 0),
    directors,
    cast,
    trailer
  };
}

const personPageCache = new Map();

export async function fetchTmdbPersonPageData(personId, settings, onProxyUsed) {
  const numericId = Number(personId);
  if (!Number.isFinite(numericId) || numericId <= 0 || !settings?.tmdbToken) {
    return null;
  }

  const lang = settings.tmdbLanguage || "ru-RU";
  const cacheKey = `${numericId}:${lang}`;
  if (personPageCache.has(cacheKey)) {
    return personPageCache.get(cacheKey);
  }

  const url = new URL(`${TMDB_API_BASE}/person/${numericId}`);
  url.searchParams.set("language", lang);
  url.searchParams.set("append_to_response", "movie_credits");

  const person = await fetchTmdbJson(url, settings, onProxyUsed);

  const normalizeCredit = (item, roleLabel) => ({
    tmdbId: String(item.id || ""),
    title: item.title || item.original_title || "",
    year: item.release_date ? item.release_date.slice(0, 4) : "",
    role: roleLabel,
    poster: item.poster_path ? getTmdbImageUrl(item.poster_path, settings, "w342") : "",
    voteAverage: Number(item.vote_average || 0),
    popularity: Number(item.popularity || 0)
  });

  const castCredits = Array.isArray(person.movie_credits?.cast)
    ? person.movie_credits.cast
        .filter((item) => item?.id && (item.title || item.original_title))
        .reduce((acc, item) => {
          if (!acc.some((c) => c.tmdbId === String(item.id))) {
            acc.push(normalizeCredit(item, item.character || ""));
          }
          return acc;
        }, [])
        .sort((a, b) => b.popularity - a.popularity || b.year.localeCompare(a.year))
    : [];

  const crewCredits = Array.isArray(person.movie_credits?.crew)
    ? person.movie_credits.crew
        .filter((item) => item?.id && item.job === "Director" && (item.title || item.original_title))
        .reduce((acc, item) => {
          if (!acc.some((c) => c.tmdbId === String(item.id))) {
            acc.push(normalizeCredit(item, "Режиссёр"));
          }
          return acc;
        }, [])
        .sort((a, b) => b.popularity - a.popularity || b.year.localeCompare(a.year))
    : [];

  const data = {
    id: person.id,
    name: person.name || "",
    profile: person.profile_path ? getTmdbImageUrl(person.profile_path, settings, "h632") : "",
    knownForDepartment: person.known_for_department || "",
    birthday: person.birthday || "",
    deathday: person.deathday || "",
    placeOfBirth: person.place_of_birth || "",
    biography: String(person.biography || "").trim(),
    castCredits,
    crewCredits
  };

  personPageCache.set(cacheKey, data);
  return data;
}

export function getRecentLookupQueries() {
  try {
    const raw = localStorage.getItem(RECENT_LOOKUPS_KEY);
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed.filter(Boolean).slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function saveRecentLookupQuery(query) {
  const normalizedQuery = String(query || "").trim();
  if (!normalizedQuery) {
    return [];
  }

  const nextQueries = [
    normalizedQuery,
    ...getRecentLookupQueries().filter((item) => item.toLocaleLowerCase("ru") !== normalizedQuery.toLocaleLowerCase("ru"))
  ].slice(0, 5);

  try {
    localStorage.setItem(RECENT_LOOKUPS_KEY, JSON.stringify(nextQueries));
  } catch {
    // ignore
  }
  return nextQueries;
}

export function clearRecentLookupQueries() {
  try {
    localStorage.removeItem(RECENT_LOOKUPS_KEY);
  } catch {
    // ignore
  }
  return [];
}
