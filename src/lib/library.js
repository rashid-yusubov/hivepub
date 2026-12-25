export function getLibraryEntryKey({ tmdbId = "", movieId = "" } = {}) {
  const cleanTmdb = String(tmdbId || "").trim();
  if (cleanTmdb) return `tmdb_${cleanTmdb}`;
  const cleanMovie = String(movieId || "").trim();
  if (cleanMovie) return `movie_${cleanMovie}`;
  return "";
}

export function sanitizeLibraryPoster(rawPoster) {
  const value = String(rawPoster || "").trim();
  if (!value || value.startsWith("data:")) return "";
  return value.slice(0, 1000);
}

export function buildLibraryEntryPayload({ tmdbMovie = null, clubMovie = null, status = "planned", watchedAt = "" } = {}) {
  const tmdbId = String(tmdbMovie?.tmdbId || tmdbMovie?.id || clubMovie?.tmdbId || "").trim();
  const movieId = String(clubMovie?.id || "").trim();
  const entryKey = getLibraryEntryKey({ tmdbId, movieId });
  if (!entryKey) return null;

  const title = String(tmdbMovie?.title || clubMovie?.title || "").trim();
  if (!title) return null;

  return {
    entryKey,
    tmdbId,
    movieId,
    title: title.slice(0, 140),
    originalTitle: String(tmdbMovie?.originalTitle || clubMovie?.originalTitle || "").trim().slice(0, 140),
    year: String(tmdbMovie?.year || clubMovie?.year || "").trim().slice(0, 8),
    genre: String(tmdbMovie?.genre || clubMovie?.genre || "").trim().slice(0, 140),
    runtime: String(tmdbMovie?.runtime || clubMovie?.runtime || "").replace(/\D+/g, "").slice(0, 4),
    director: String(tmdbMovie?.director || clubMovie?.director || "").trim().slice(0, 140),
    poster: sanitizeLibraryPoster(tmdbMovie?.poster || clubMovie?.poster),
    notes: String(tmdbMovie?.notes || tmdbMovie?.overview || clubMovie?.notes || "").trim().slice(0, 1200),
    status: status === "watched" ? "watched" : "planned",
    watchedAt: status === "watched" ? String(watchedAt || "").trim().slice(0, 16) : ""
  };
}

function getEntryTimestampMs(entry) {
  const ts = entry?.updatedAt?.toMillis?.();
  if (Number.isFinite(ts) && ts > 0) return ts;
  if (entry?.watchedAt) {
    const parsed = Date.parse(String(entry.watchedAt));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

export function isClubMovieRatedByUser(movie, uid) {
  if (!movie || !uid || movie.status === "planned") return false;
  return Number(movie.userRatings?.[uid]?.value || 0) > 0;
}

export function buildUnifiedUserLibrary({ libraryEntries = [], movies = [], uid = "" } = {}) {
  const cleanUid = String(uid || "").trim();
  const clubById = new Map();
  const clubByTmdb = new Map();

  for (const movie of movies) {
    if (!movie) continue;
    const mId = String(movie.id || "").trim();
    const tId = String(movie.tmdbId || "").trim();
    if (mId) clubById.set(mId, movie);
    if (tId) clubByTmdb.set(tId, movie);
  }

  const unified = [];
  const seenKeys = new Set();
  const seenMovieIds = new Set();
  const seenTmdbIds = new Set();

  for (const raw of libraryEntries) {
    if (!raw) continue;
    const rawMovieId = String(raw.movieId || "").trim();
    const rawTmdbId = String(raw.tmdbId || "").trim();
    const clubMatch = (rawMovieId && clubById.get(rawMovieId)) || (rawTmdbId && clubByTmdb.get(rawTmdbId)) || null;
    const isRatedInClub = Boolean(clubMatch && cleanUid && isClubMovieRatedByUser(clubMatch, cleanUid));
    const clubRating = isRatedInClub ? Number(clubMatch.userRatings[cleanUid].value) : 0;

    const entryKey = String(raw.entryKey || getLibraryEntryKey({
      tmdbId: rawTmdbId || clubMatch?.tmdbId || "",
      movieId: rawMovieId || clubMatch?.id || ""
    })).trim();
    const movieId = rawMovieId || String(clubMatch?.id || "").trim();
    const tmdbId = rawTmdbId || String(clubMatch?.tmdbId || "").trim();
    const status = isRatedInClub || raw.status === "watched" ? "watched" : "planned";
    const clubWatchedDate = clubMatch && clubMatch.status !== "planned"
      ? String(clubMatch.watchedOn || "").trim()
      : "";
    const watchedAt = status === "watched"
      ? String(clubWatchedDate || raw.watchedAt || "").trim().slice(0, 16)
      : "";

    const merged = {
      ...raw,
      entryKey,
      movieId,
      tmdbId,
      title: String(raw.title || clubMatch?.title || "").trim(),
      originalTitle: String(raw.originalTitle || clubMatch?.originalTitle || "").trim(),
      year: String(raw.year || clubMatch?.year || "").trim(),
      genre: String(raw.genre || clubMatch?.genre || "").trim(),
      runtime: String(raw.runtime || clubMatch?.runtime || "").replace(/\D+/g, "").slice(0, 4),
      director: String(raw.director || clubMatch?.director || "").trim(),
      poster: String(raw.poster || clubMatch?.poster || "").trim(),
      notes: String(raw.notes || clubMatch?.notes || "").trim(),
      status,
      watchedAt,
      myRating: clubRating,
      source: "library",
      updatedAtMs: getEntryTimestampMs({ ...raw, watchedAt })
    };

    unified.push(merged);
    if (entryKey) seenKeys.add(entryKey);
    if (movieId) seenMovieIds.add(movieId);
    if (tmdbId) seenTmdbIds.add(tmdbId);
  }

  if (cleanUid) {
    for (const movie of movies) {
      const isRated = isClubMovieRatedByUser(movie, cleanUid);
      const isOwnPlanned = movie?.status === "planned" && String(movie?.createdBy || "").trim() === cleanUid;
      if (!isRated && !isOwnPlanned) continue;

      const movieId = String(movie.id || "").trim();
      const tmdbId = String(movie.tmdbId || "").trim();
      const entryKey = getLibraryEntryKey({ tmdbId, movieId });
      if (!entryKey) continue;
      if (seenKeys.has(entryKey) || (movieId && seenMovieIds.has(movieId)) || (tmdbId && seenTmdbIds.has(tmdbId))) {
        continue;
      }

      const status = isRated ? "watched" : "planned";
      const watchedAt = isRated ? String(movie.watchedOn || "").trim().slice(0, 16) : "";
      const myRating = isRated ? Number(movie.userRatings?.[cleanUid]?.value || 0) : 0;
      const createdAtMs = typeof movie.createdAt?.toMillis === "function"
        ? movie.createdAt.toMillis()
        : (Number(movie.createdAt?.seconds) > 0 ? Number(movie.createdAt.seconds) * 1000 : 0);

      unified.push({
        entryKey,
        tmdbId,
        movieId,
        title: String(movie.title || "").trim(),
        originalTitle: String(movie.originalTitle || "").trim(),
        year: String(movie.year || "").trim(),
        genre: String(movie.genre || "").trim(),
        runtime: String(movie.runtime || "").replace(/\D+/g, "").slice(0, 4),
        director: String(movie.director || "").trim(),
        poster: String(movie.poster || "").trim(),
        notes: String(movie.notes || "").trim(),
        status,
        watchedAt,
        myRating,
        source: isRated ? "club-rating" : "club-planned",
        updatedAt: movie.createdAt || null,
        updatedAtMs: isRated ? getEntryTimestampMs({ watchedAt }) : createdAtMs
      });

      seenKeys.add(entryKey);
      if (movieId) seenMovieIds.add(movieId);
      if (tmdbId) seenTmdbIds.add(tmdbId);
    }
  }

  return unified;
}

export function computeWatchStats(entries = []) {
  let watchedCount = 0;
  let plannedCount = 0;
  let totalMinutes = 0;
  const genreCounts = new Map();
  const recentMap = new Map();

  for (const item of entries) {
    if (item.status === "watched") {
      watchedCount += 1;
      const mins = Number(item.runtime);
      if (Number.isFinite(mins) && mins > 0) {
        totalMinutes += mins;
      }
      if (item.watchedAt) {
        const key = String(item.watchedAt).slice(0, 10);
        recentMap.set(key, (recentMap.get(key) || 0) + 1);
      }
    } else {
      plannedCount += 1;
    }

    if (item.genre) {
      for (const raw of String(item.genre).split(",")) {
        const g = raw.trim();
        if (!g) continue;
        genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
      }
    }
  }

  const total = watchedCount + plannedCount;
  const totalGenreMentions = Array.from(genreCounts.values()).reduce((sum, n) => sum + n, 0) || 1;
  const topGenres = Array.from(genreCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ru"))
    .slice(0, 5)
    .map(([name, count]) => ({
      name,
      count,
      percent: Math.round((count / totalGenreMentions) * 100)
    }));

  return {
    total,
    watchedCount,
    plannedCount,
    totalMinutes,
    topGenres,
    activityByDate: recentMap
  };
}

export function formatTotalWatchTime(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (!mins) return "0 мин";
  const days = Math.floor(mins / (60 * 24));
  const hours = Math.floor((mins % (60 * 24)) / 60);
  const restMins = mins % 60;

  if (days > 0) {
    return hours > 0 ? `${days} д ${hours} ч` : `${days} д`;
  }
  if (hours > 0) {
    return restMins > 0 ? `${hours} ч ${restMins} мин` : `${hours} ч`;
  }
  return `${restMins} мин`;
}
