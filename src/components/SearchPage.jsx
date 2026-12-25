import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Flame,
  LayoutGrid,
  LayoutList,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  User,
  Users,
  X
} from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  SEARCH_QUICK_CATEGORIES,
  TMDB_DISCOVER_GENRES,
  clearRecentLookupQueries,
  discoverTmdbMovies,
  fetchTmdbPopularMovies,
  fetchTmdbPopularPeople,
  fetchTmdbPresetMovies,
  fetchTmdbTrendingMovies,
  getQuickCategoryLabel,
  getRecentLookupQueries,
  getTmdbGenreName,
  resolveTmdbPosterUrl,
  saveRecentLookupQuery,
  searchTmdbMoviesPaged,
  searchTmdbPeople
} from "../lib/tmdb";
import { getDepartmentLabel, searchClubMovies } from "../lib/search";
import {
  formatRuntime,
  getAverageRating,
  getRatingToneClass,
  getUserLabel,
  sanitizeYearInput
} from "../lib/utils";
import { ListStatusMenu } from "./ListStatusMenu";
import { PosterSlot } from "./PosterSlot";
import { TmdbMoviePreviewDialog } from "./TmdbMoviePreviewDialog";
import { UserAvatar } from "./UserAvatar";

const SEARCH_VIEW_KEY = "pidr-search-view-v1";

const QUICK_CATEGORY_ICONS = {
  trending: Flame,
  new: Sparkles,
  upcoming: Calendar,
  people: User,
  members: Users
};

function PosterCard({
  title,
  subtitle,
  poster,
  rating,
  badgeTag,
  tmdbSettings,
  tmdbMovie = null,
  clubMovie = null,
  onClick,
  onStatusSuccess,
  className = ""
}) {
  return (
    <div className={`search-poster-card ${className}`.trim()}>
      <div className="search-poster-media">
        <button
          type="button"
          className="search-poster-trigger"
          aria-label={title}
          onClick={onClick}
        >
          <PosterSlot
            poster={poster}
            tmdbSettings={tmdbSettings}
            alt={`Постер: ${title}`}
            className="search-poster-slot"
            iconSize={28}
          >
            {rating > 0 ? (
              <span className={`profile-movie-badge ${getRatingToneClass(rating)}`}>
                <Star size={11} fill="currentColor" aria-hidden="true" />
                <span>{rating.toFixed(1)}</span>
              </span>
            ) : null}
            {badgeTag ? (
              <span className="search-club-badge">{badgeTag}</span>
            ) : null}
          </PosterSlot>
        </button>

        {tmdbMovie || clubMovie ? (
          <ListStatusMenu
            tmdbMovie={tmdbMovie}
            clubMovie={clubMovie}
            variant="icon"
            onStatusSuccess={onStatusSuccess}
          />
        ) : null}
      </div>

      <button type="button" className="search-poster-meta" onClick={onClick}>
        <strong title={title}>{title}</strong>
        {subtitle ? <span>{subtitle}</span> : null}
      </button>
    </div>
  );
}

function CompactMovieRow({
  title,
  year,
  meta,
  overview,
  poster,
  rating,
  tmdbSettings,
  tmdbMovie = null,
  clubMovie = null,
  onClick,
  onStatusSuccess
}) {
  return (
    <article className="library-list-card">
      <PosterSlot
        poster={poster}
        tmdbSettings={tmdbSettings}
        alt={`Постер: ${title}`}
        fallbackText={year || "Постер"}
        loading="lazy"
      />

      <div className="library-list-body">
        <div className="library-list-head">
          <h3 className="library-list-title">
            <button
              type="button"
              className="library-card-link"
              aria-label={`Подробнее о фильме «${title}»`}
              onClick={onClick}
            >
              {title}
            </button>
          </h3>
          {year ? <span className="library-list-year">{year}</span> : null}
        </div>

        {meta ? <p className="library-list-meta library-list-meta-desktop">{meta}</p> : null}
        {(year || meta) ? (
          <p className="library-list-meta library-list-meta-mobile">
            {[year, meta].filter(Boolean).join(" • ")}
          </p>
        ) : null}
        {overview ? <p className="library-list-desc">{overview}</p> : null}
      </div>

      <div className="library-list-actions">
        {rating > 0 ? (
          <div
            className={`library-score-box ${getRatingToneClass(rating)}`}
            aria-label={`Рейтинг ${rating.toFixed(1)} из 10`}
          >
            <span className="library-score-value">{rating.toFixed(1)}</span>
          </div>
        ) : null}

        <ListStatusMenu
          tmdbMovie={tmdbMovie}
          clubMovie={clubMovie}
          variant="list"
          onStatusSuccess={onStatusSuccess}
        />
      </div>
    </article>
  );
}

function PersonPortraitTile({ person, tmdbSettings, onOpen }) {
  const photoUrl = person.profile ? resolveTmdbPosterUrl(person.profile, tmdbSettings) : "";
  return (
    <button
      type="button"
      className="search-portrait-tile"
      onClick={() => onOpen(person.id)}
    >
      <div className={`search-portrait-circle${!photoUrl ? " is-placeholder" : ""}`}>
        {photoUrl ? (
          <img src={photoUrl} alt={person.name} loading="lazy" />
        ) : (
          <User size={26} aria-hidden="true" />
        )}
      </div>
      <strong title={person.name}>{person.name}</strong>
      <span>{getDepartmentLabel(person.department)}</span>
    </button>
  );
}

function ShelfArrows({ scrollRef, label }) {
  const scrollBy = (direction) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(300, el.clientWidth * 0.78),
      behavior: "smooth"
    });
  };

  return (
    <div className="home-strip-arrows" aria-label={label}>
      <button type="button" className="home-strip-arrow" aria-label="Прокрутить влево" onClick={() => scrollBy(-1)}>
        <ChevronLeft size={16} />
      </button>
      <button type="button" className="home-strip-arrow" aria-label="Прокрутить вправо" onClick={() => scrollBy(1)}>
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

export function SearchPage() {
  const {
    currentUser,
    users,
    movies,
    tmdbSettings,
    setTmdbSettings,
    searchRoute,
    updateSearchRoute,
    openMoviePage,
    openTmdbMoviePage,
    openProfilePage,
    openPersonPage,
    setAuthOpen,
    showToast
  } = useApp();

  const scope = searchRoute.scope || "all";
  const selectedGenreId = searchRoute.genreId || "";
  const activePreset = searchRoute.preset || "";
  const yearFilter = searchRoute.year || "";
  const clubStatus = searchRoute.status || "all";
  const clubSort = searchRoute.sort || "relevance";
  const discoverSort = searchRoute.discoverSort || "popularity.desc";

  const [query, setQuery] = useState(() => searchRoute.query || "");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const setScope = useCallback((nextScope) => {
    updateSearchRoute({ scope: nextScope }, { replace: true });
  }, [updateSearchRoute]);

  const setSelectedGenreId = useCallback((nextGenreId, { replace = false } = {}) => {
    updateSearchRoute({ genreId: nextGenreId }, { replace });
  }, [updateSearchRoute]);

  const setYearFilter = useCallback((nextYear) => {
    updateSearchRoute({ year: nextYear }, { replace: true });
  }, [updateSearchRoute]);

  const setClubStatus = useCallback((nextStatus) => {
    updateSearchRoute({ status: nextStatus }, { replace: true });
  }, [updateSearchRoute]);

  const setClubSort = useCallback((nextSort) => {
    updateSearchRoute({ sort: nextSort }, { replace: true });
  }, [updateSearchRoute]);

  const setDiscoverSort = useCallback((nextSort) => {
    updateSearchRoute({ discoverSort: nextSort }, { replace: true });
  }, [updateSearchRoute]);
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem(SEARCH_VIEW_KEY) === "list" ? "list" : "grid";
    } catch {
      return "grid";
    }
  });

  const [recentQueries, setRecentQueries] = useState(() => getRecentLookupQueries());
  const [trendingMovies, setTrendingMovies] = useState([]);
  const [popularMovies, setPopularMovies] = useState([]);
  const [browseLoading, setBrowseLoading] = useState(false);

  const [tmdbMovies, setTmdbMovies] = useState([]);
  const [tmdbPage, setTmdbPage] = useState(1);
  const [tmdbTotalPages, setTmdbTotalPages] = useState(1);
  const [tmdbTotalResults, setTmdbTotalResults] = useState(0);
  const [tmdbPeople, setTmdbPeople] = useState([]);
  const [tmdbLoading, setTmdbLoading] = useState(false);
  const [tmdbLoadingMore, setTmdbLoadingMore] = useState(false);
  const [tmdbError, setTmdbError] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  const [previewMovie, setPreviewMovie] = useState(null);

  const inputRef = useRef(null);
  const trendingStripRef = useRef(null);
  const peopleStripRef = useRef(null);
  const searchSeqRef = useRef(0);
  const lastHashQueryRef = useRef(searchRoute.query || "");

  const hasTmdbToken = Boolean(tmdbSettings?.tmdbToken);
  const trimmed = query.trim();
  const cleanYear = yearFilter.length === 4 ? yearFilter : "";
  const selectedGenreName = selectedGenreId ? getTmdbGenreName(selectedGenreId) : "";
  const activePresetLabel = activePreset ? getQuickCategoryLabel(activePreset) : "";
  const hasActiveFilters = Boolean(selectedGenreId || activePreset || cleanYear || clubStatus !== "all");
  const isResultsMode = Boolean(trimmed || selectedGenreId || activePreset || cleanYear);
  const activeFilterCount = (selectedGenreId ? 1 : 0) + (cleanYear ? 1 : 0) + (clubStatus !== "all" ? 1 : 0);

  // Sync query when browser history navigates to a different #/search?q=...
  useEffect(() => {
    if (searchRoute.query !== lastHashQueryRef.current) {
      lastHashQueryRef.current = searchRoute.query;
      setQuery(searchRoute.query || "");
    }
  }, [searchRoute.query]);

  // Autofocus on desktop mount only
  useEffect(() => {
    if (window.innerWidth > 900 && !searchRoute.genreId && !searchRoute.preset && !searchRoute.year) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, []);

  // Sync debounced query into URL hash without overwriting genre/year/scope/sort
  useEffect(() => {
    const timerId = window.setTimeout(() => {
      if (!window.location.hash.startsWith("#/search")) return;
      if (trimmed !== lastHashQueryRef.current) {
        lastHashQueryRef.current = trimmed;
        updateSearchRoute({ query: trimmed }, { replace: true });
      }
    }, 300);
    return () => window.clearTimeout(timerId);
  }, [trimmed, updateSearchRoute]);

  const handleViewModeChange = (nextMode) => {
    setViewMode(nextMode);
    try {
      localStorage.setItem(SEARCH_VIEW_KEY, nextMode);
    } catch {
      // ignore
    }
  };

  // Load trending + popular movies for the discovery canvas
  useEffect(() => {
    if (!hasTmdbToken || isResultsMode) return undefined;
    let cancelled = false;
    setBrowseLoading(true);
    const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));

    Promise.all([
      fetchTmdbTrendingMovies(tmdbSettings, onProxy).catch(() => []),
      fetchTmdbPopularMovies(tmdbSettings, onProxy).catch(() => [])
    ])
      .then(([trending, popular]) => {
        if (cancelled) return;
        setTrendingMovies(trending);
        setPopularMovies(popular);
      })
      .finally(() => {
        if (!cancelled) setBrowseLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hasTmdbToken, isResultsMode, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, setTmdbSettings]);

  const clubByTmdbId = useMemo(() => {
    const map = new Map();
    for (const movie of movies) {
      if (movie.tmdbId) map.set(String(movie.tmdbId), movie);
    }
    return map;
  }, [movies]);

  // Local club search / filter
  const clubMovies = useMemo(
    () => searchClubMovies(movies, trimmed, {
      statusFilter: scope === "club" ? clubStatus : "all",
      yearFilter: cleanYear,
      genreFilter: selectedGenreName,
      sortBy: clubSort,
      users,
      includeProposer: Boolean(currentUser)
    }),
    [movies, trimmed, scope, clubStatus, cleanYear, selectedGenreName, clubSort, users, currentUser]
  );

  const totalClubCount = useMemo(
    () => (scope === "club" && clubStatus !== "all"
      ? searchClubMovies(movies, trimmed, {
          yearFilter: cleanYear,
          genreFilter: selectedGenreName,
          users,
          includeProposer: Boolean(currentUser)
        }).length
      : clubMovies.length),
    [scope, clubStatus, movies, trimmed, cleanYear, selectedGenreName, users, currentUser, clubMovies.length]
  );

  // Instant club participants search (signed-in users)
  const clubUsers = useMemo(() => {
    if (!currentUser || !trimmed) return [];
    const q = trimmed.toLocaleLowerCase("ru");
    return users
      .filter((u) => {
        const label = getUserLabel(u).toLocaleLowerCase("ru");
        const email = String(u.email || "").toLocaleLowerCase("ru");
        return label.includes(q) || email.includes(q);
      })
      .slice(0, 8);
  }, [currentUser, users, trimmed]);

  const isPeoplePreset = !trimmed && !selectedGenreId && !cleanYear && activePreset === "people";
  const isMembersPreset = !trimmed && !selectedGenreId && !cleanYear && activePreset === "members";
  const isDirectoryPreset = isPeoplePreset || isMembersPreset;

  // Debounced TMDB search, preset category, or discover by genre/year
  useEffect(() => {
    const shouldSearchText = trimmed.length >= 2;
    const shouldPopularPeople = !trimmed && !selectedGenreId && !cleanYear && activePreset === "people";
    const shouldMoviePreset = !trimmed && !selectedGenreId && !cleanYear && Boolean(activePreset) && activePreset !== "people" && activePreset !== "members";
    const shouldDiscover = !trimmed && Boolean(selectedGenreId || cleanYear);

    if (!hasTmdbToken || (!shouldSearchText && !shouldPopularPeople && !shouldMoviePreset && !shouldDiscover)) {
      setTmdbMovies([]);
      setTmdbPeople([]);
      setTmdbPage(1);
      setTmdbTotalPages(1);
      setTmdbTotalResults(0);
      setTmdbLoading(false);
      setTmdbError("");
      return undefined;
    }

    const seq = ++searchSeqRef.current;
    let cancelled = false;
    setTmdbLoading(true);
    setTmdbError("");

    const timerId = window.setTimeout(async () => {
      const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));
      try {
        if (shouldSearchText) {
          const [movieRes, peopleRes] = await Promise.all([
            searchTmdbMoviesPaged(trimmed, tmdbSettings, { page: 1, year: cleanYear }, onProxy),
            searchTmdbPeople(trimmed, tmdbSettings, onProxy).catch(() => [])
          ]);
          if (cancelled || seq !== searchSeqRef.current) return;
          setTmdbMovies(movieRes.results);
          setTmdbPage(movieRes.page);
          setTmdbTotalPages(movieRes.totalPages);
          setTmdbTotalResults(movieRes.totalResults);
          setTmdbPeople(peopleRes);
        } else if (shouldPopularPeople) {
          const res = await fetchTmdbPopularPeople(tmdbSettings, 1, onProxy);
          if (cancelled || seq !== searchSeqRef.current) return;
          setTmdbMovies([]);
          setTmdbPeople(res.results);
          setTmdbPage(res.page);
          setTmdbTotalPages(res.totalPages);
          setTmdbTotalResults(res.totalResults);
        } else if (shouldMoviePreset) {
          const res = await fetchTmdbPresetMovies(activePreset, tmdbSettings, 1, onProxy);
          if (cancelled || seq !== searchSeqRef.current) return;
          setTmdbMovies(res.results);
          setTmdbPage(res.page);
          setTmdbTotalPages(res.totalPages);
          setTmdbTotalResults(res.totalResults);
          setTmdbPeople([]);
        } else {
          const res = await discoverTmdbMovies(
            tmdbSettings,
            { page: 1, genreId: selectedGenreId, year: cleanYear, sortBy: discoverSort },
            onProxy
          );
          if (cancelled || seq !== searchSeqRef.current) return;
          setTmdbMovies(res.results);
          setTmdbPage(res.page);
          setTmdbTotalPages(res.totalPages);
          setTmdbTotalResults(res.totalResults);
          setTmdbPeople([]);
        }
      } catch (err) {
        if (cancelled || seq !== searchSeqRef.current) return;
        setTmdbMovies([]);
        setTmdbPeople([]);
        setTmdbTotalResults(0);
        setTmdbTotalPages(1);
        setTmdbError(err instanceof Error ? err.message : "Не удалось загрузить результаты поиска.");
      } finally {
        if (!cancelled && seq === searchSeqRef.current) {
          setTmdbLoading(false);
        }
      }
    }, shouldSearchText ? 280 : 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [trimmed, selectedGenreId, activePreset, cleanYear, discoverSort, hasTmdbToken, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, retryTick, setTmdbSettings]);

  const handleLoadMoreTmdb = useCallback(async () => {
    if (tmdbLoadingMore || tmdbPage >= tmdbTotalPages || !hasTmdbToken) return;
    const nextPage = tmdbPage + 1;
    const seq = searchSeqRef.current;
    setTmdbLoadingMore(true);
    try {
      const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));
      if (isPeoplePreset) {
        const res = await fetchTmdbPopularPeople(tmdbSettings, nextPage, onProxy);
        if (seq !== searchSeqRef.current) return;
        setTmdbPeople((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...res.results.filter((p) => !seen.has(p.id))];
        });
        setTmdbPage(res.page);
        setTmdbTotalPages(res.totalPages);
        return;
      }
      const shouldPreset = !trimmed && !selectedGenreId && !cleanYear && Boolean(activePreset) && activePreset !== "members";
      const res = trimmed.length >= 2
        ? await searchTmdbMoviesPaged(trimmed, tmdbSettings, { page: nextPage, year: cleanYear }, onProxy)
        : shouldPreset
          ? await fetchTmdbPresetMovies(activePreset, tmdbSettings, nextPage, onProxy)
          : await discoverTmdbMovies(
              tmdbSettings,
              { page: nextPage, genreId: selectedGenreId, year: cleanYear, sortBy: discoverSort },
              onProxy
            );
      if (seq !== searchSeqRef.current) return;
      setTmdbMovies((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...res.results.filter((m) => !seen.has(m.id))];
      });
      setTmdbPage(res.page);
      setTmdbTotalPages(res.totalPages);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Не удалось загрузить ещё результаты.", "error", "info");
    } finally {
      setTmdbLoadingMore(false);
    }
  }, [tmdbLoadingMore, tmdbPage, tmdbTotalPages, hasTmdbToken, isPeoplePreset, trimmed, tmdbSettings, cleanYear, selectedGenreId, activePreset, discoverSort, setTmdbSettings, showToast]);

  const handleStatusSuccess = useCallback((status, movieTitle) => {
    if (status !== "none" && movieTitle) {
      setRecentQueries(saveRecentLookupQuery(movieTitle));
    }
  }, []);

  const handleOpenClubMovie = useCallback((movieId) => {
    if (trimmed) setRecentQueries(saveRecentLookupQuery(trimmed));
    openMoviePage(movieId);
  }, [trimmed, openMoviePage]);

  const handleOpenExternalMovie = useCallback((movie) => {
    if (!movie) return;
    if (trimmed) setRecentQueries(saveRecentLookupQuery(trimmed));
    if (typeof window !== "undefined" && window.innerWidth <= 640) {
      openTmdbMoviePage(movie.id);
    } else {
      setPreviewMovie(movie);
    }
  }, [trimmed, openTmdbMoviePage]);

  const handleOpenPerson = useCallback((personId) => {
    if (trimmed) setRecentQueries(saveRecentLookupQuery(trimmed));
    openPersonPage(personId);
  }, [trimmed, openPersonPage]);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (trimmed) {
      setRecentQueries(saveRecentLookupQuery(trimmed));
      lastHashQueryRef.current = trimmed;
      updateSearchRoute({ query: trimmed }, { replace: true });
    }
    inputRef.current?.blur();
  };

  const handleInputKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.isComposing || e.keyCode === 229) return;
      e.currentTarget.form?.requestSubmit();
      return;
    }
    if (e.key === "Escape" && query) {
      e.preventDefault();
      e.stopPropagation();
      setQuery("");
    }
  };

  const handleResetFilters = () => {
    updateSearchRoute(
      {
        genreId: "",
        preset: "",
        year: "",
        status: "all",
        sort: "relevance",
        discoverSort: "popularity.desc"
      },
      { replace: true }
    );
  };

  const handleGenreToggle = (genreId) => {
    const next = String(genreId);
    const nextGenreId = selectedGenreId === next ? "" : next;
    updateSearchRoute({ genreId: nextGenreId, preset: "", scope: "all" }, { replace: false });
    const board = document.querySelector(".board");
    if (board) board.scrollTop = 0;
  };

  const handlePresetToggle = (presetId) => {
    const nextPreset = activePreset === presetId ? "" : presetId;
    lastHashQueryRef.current = "";
    setQuery("");
    updateSearchRoute(
      { query: "", genreId: "", year: "", preset: nextPreset, scope: "all" },
      { replace: false }
    );
    const board = document.querySelector(".board");
    if (board) board.scrollTop = 0;
  };

  // Apply client-side genre filter when doing text search on TMDB
  const filteredTmdbMovies = useMemo(() => {
    if (!trimmed || !selectedGenreId) return tmdbMovies;
    const targetId = Number(selectedGenreId);
    return tmdbMovies.filter((m) => !m.genreIds?.length || m.genreIds.includes(targetId));
  }, [tmdbMovies, trimmed, selectedGenreId]);

  const visibleTmdbList = filteredTmdbMovies;
  const fallbackClubMovies = useMemo(
    () => movies
      .slice()
      .sort((a, b) => String(b.watchedOn || "").localeCompare(String(a.watchedOn || "")))
      .slice(0, 12),
    [movies]
  );

  const renderTmdbCollection = (list) => {
    if (viewMode === "list") {
      return (
        <div className="library-list">
          {list.map((movie) => {
            const clubMatch = clubByTmdbId.get(movie.id) || null;
            const avg = clubMatch && clubMatch.status !== "planned" ? getAverageRating(clubMatch) : 0;
            const rating = avg > 0 ? avg : movie.rating;
            const genreLabels = (movie.genreIds || [])
              .map((id) => getTmdbGenreName(id))
              .filter(Boolean)
              .slice(0, 3)
              .join(", ")
              .toLocaleLowerCase("ru");
            const meta = [genreLabels, movie.originalTitle].filter(Boolean).join(" • ");
            return (
              <CompactMovieRow
                key={movie.id}
                title={movie.title}
                year={movie.year}
                meta={meta}
                overview={movie.overview}
                poster={movie.poster}
                rating={rating}
                tmdbSettings={tmdbSettings}
                tmdbMovie={movie}
                clubMovie={clubMatch}
                onClick={() => (clubMatch ? handleOpenClubMovie(clubMatch.id) : handleOpenExternalMovie(movie))}
                onStatusSuccess={handleStatusSuccess}
              />
            );
          })}
        </div>
      );
    }

    return (
      <div className="search-poster-grid">
        {list.map((movie) => {
          const clubMatch = clubByTmdbId.get(movie.id) || null;
          const avg = clubMatch && clubMatch.status !== "planned" ? getAverageRating(clubMatch) : 0;
          const rating = avg > 0 ? avg : movie.rating;
          const badgeTag = clubMatch ? (clubMatch.status === "planned" ? "В плане" : "В клубе") : "";
          return (
            <PosterCard
              key={movie.id}
              title={movie.title}
              subtitle={movie.year || "Фильм"}
              poster={movie.poster}
              rating={rating}
              badgeTag={badgeTag}
              tmdbSettings={tmdbSettings}
              tmdbMovie={movie}
              clubMovie={clubMatch}
              onClick={() => (clubMatch ? handleOpenClubMovie(clubMatch.id) : handleOpenExternalMovie(movie))}
              onStatusSuccess={handleStatusSuccess}
            />
          );
        })}
      </div>
    );
  };

  const renderClubCollection = (list) => {
    if (viewMode === "list") {
      return (
        <div className="library-list">
          {list.map((movie) => {
            const isPlanned = movie.status === "planned";
            const avg = isPlanned ? 0 : getAverageRating(movie);
            const genreShort = (movie.genre || "")
              .split(",")
              .map((g) => g.trim())
              .filter(Boolean)
              .slice(0, 3)
              .join(", ");
            const meta = [genreShort, formatRuntime(movie.runtime), movie.director]
              .filter(Boolean)
              .join(" • ");
            return (
              <CompactMovieRow
                key={movie.id}
                title={movie.title}
                year={movie.year}
                meta={meta}
                overview={movie.notes}
                poster={movie.poster}
                rating={avg}
                tmdbSettings={tmdbSettings}
                clubMovie={movie}
                onClick={() => handleOpenClubMovie(movie.id)}
                onStatusSuccess={handleStatusSuccess}
              />
            );
          })}
        </div>
      );
    }

    return (
      <div className="search-poster-grid">
        {list.map((movie) => {
          const isPlanned = movie.status === "planned";
          const avg = isPlanned ? 0 : getAverageRating(movie);
          const firstGenre = (movie.genre || "").split(",")[0]?.trim() || "";
          const subtitle = [movie.year, firstGenre].filter(Boolean).join(" • ") || "Фильм";
          return (
            <PosterCard
              key={movie.id}
              title={movie.title}
              subtitle={subtitle}
              poster={movie.poster}
              rating={avg}
              badgeTag={isPlanned ? "В плане" : ""}
              tmdbSettings={tmdbSettings}
              clubMovie={movie}
              onClick={() => handleOpenClubMovie(movie.id)}
              onStatusSuccess={handleStatusSuccess}
            />
          );
        })}
      </div>
    );
  };

  const hasAnyResults = clubMovies.length > 0
    || clubUsers.length > 0
    || visibleTmdbList.length > 0
    || tmdbPeople.length > 0;

  const isMoviePreset = !trimmed && !selectedGenreId && !cleanYear && Boolean(activePreset) && !isDirectoryPreset;
  const showScopeBar = isResultsMode && !isDirectoryPreset && !isMoviePreset && (
    totalClubCount > 0 || scope === "club" || (trimmed.length >= 2 && tmdbPeople.length > 0) || scope === "people"
  );

  const renderViewSwitch = () => (
    <div className="library-view-switch search-view-switch" role="group" aria-label="Вид списка">
      <button
        type="button"
        className="library-view-btn"
        aria-label="Сетка"
        aria-pressed={viewMode === "grid"}
        title="Сетка"
        onClick={() => handleViewModeChange("grid")}
      >
        <LayoutGrid size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="library-view-btn"
        aria-label="Список"
        aria-pressed={viewMode === "list"}
        title="Список"
        onClick={() => handleViewModeChange("list")}
      >
        <LayoutList size={15} aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <main className="board search-board">
      <div className="search-page">
        <header className="search-top">
          <div className="search-top-head">
            <h1 className="search-title">Поиск</h1>
          </div>

          <form className="search-bar-form" role="search" onSubmit={handleFormSubmit}>
            <label htmlFor="search-page-input" className="visually-hidden">
              Поиск фильмов, актёров и режиссёров
            </label>
            <div className="search-bar">
              <Search size={19} className="search-bar-icon" aria-hidden="true" />
              <input
                ref={inputRef}
                id="search-page-input"
                type="search"
                className="search-bar-input"
                placeholder="Фильмы, актёры, режиссёры, жанры..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                autoComplete="off"
                enterKeyHint="search"
                spellCheck={false}
              />
              {tmdbLoading ? (
                <Loader2 size={17} className="search-bar-spinner search-spin" aria-hidden="true" />
              ) : null}
              {query ? (
                <button
                  type="button"
                  className="search-bar-icon-btn"
                  aria-label="Очистить"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                className={`search-bar-icon-btn search-filter-toggle${filtersOpen || activeFilterCount > 0 ? " is-active" : ""}`}
                aria-expanded={filtersOpen}
                aria-label="Фильтры"
                title="Фильтры"
                onClick={() => setFiltersOpen((prev) => !prev)}
              >
                <SlidersHorizontal size={16} aria-hidden="true" />
                {activeFilterCount > 0 ? (
                  <span className="search-filter-dot" aria-hidden="true" />
                ) : null}
              </button>
            </div>
          </form>

          {!trimmed && (hasTmdbToken || currentUser) ? (
            <div className="search-quick-cats" role="list" aria-label="Быстрые категории">
              {SEARCH_QUICK_CATEGORIES.filter((category) => {
                if (category.id === "members") return Boolean(currentUser);
                return hasTmdbToken;
              }).map((category) => {
                const Icon = QUICK_CATEGORY_ICONS[category.id] || Sparkles;
                const isActive = activePreset === category.id && !selectedGenreId && !cleanYear;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="listitem"
                    className={`search-quick-cat${isActive ? " is-active" : ""}`}
                    aria-pressed={isActive}
                    onClick={() => handlePresetToggle(category.id)}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{category.label}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {filtersOpen ? (
            <div className="search-filters-panel" role="region" aria-label="Фильтры поиска">
              <div className="search-filters-row">
                <div className="search-filter-group search-filter-genres">
                  <span className="search-filter-label">Жанр</span>
                  <div className="search-filter-chips">
                    <button
                      type="button"
                      className={`search-chip${!selectedGenreId ? " is-active" : ""}`}
                      onClick={() => setSelectedGenreId("", { replace: true })}
                    >
                      Все
                    </button>
                    {TMDB_DISCOVER_GENRES.map((genre) => (
                      <button
                        key={genre.id}
                        type="button"
                        className={`search-chip${selectedGenreId === String(genre.id) ? " is-active" : ""}`}
                        onClick={() => handleGenreToggle(genre.id)}
                      >
                        {genre.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="search-filters-row search-filters-inline">
                <label className="search-filter-field">
                  <span className="search-filter-label">Год</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Любой"
                    className="search-filter-input"
                    value={yearFilter}
                    onChange={(e) => setYearFilter(sanitizeYearInput(e.target.value))}
                  />
                </label>

                {!trimmed && hasTmdbToken ? (
                  <label className="search-filter-field">
                    <span className="search-filter-label">Сортировка</span>
                    <select
                      className="library-select search-filter-select"
                      value={discoverSort}
                      onChange={(e) => setDiscoverSort(e.target.value)}
                    >
                      <option value="popularity.desc">По популярности</option>
                      <option value="vote_average.desc">По рейтингу</option>
                      <option value="primary_release_date.desc">Новинки</option>
                    </select>
                  </label>
                ) : null}

                <label className="search-filter-field">
                  <span className="search-filter-label">В клубе</span>
                  <select
                    className="library-select search-filter-select"
                    value={clubStatus}
                    onChange={(e) => setClubStatus(e.target.value)}
                  >
                    <option value="all">Все статусы</option>
                    <option value="watched">Просмотренные</option>
                    <option value="planned">К просмотру</option>
                  </select>
                </label>

                <label className="search-filter-field">
                  <span className="search-filter-label">Сортировка клуба</span>
                  <select
                    className="library-select search-filter-select"
                    value={clubSort}
                    onChange={(e) => setClubSort(e.target.value)}
                  >
                    <option value="relevance">По совпадению</option>
                    <option value="rating">По рейтингу</option>
                    <option value="year">По году</option>
                    <option value="title">По названию</option>
                  </select>
                </label>

                {hasActiveFilters ? (
                  <button
                    type="button"
                    className="search-reset-link"
                    onClick={handleResetFilters}
                  >
                    Сбросить
                  </button>
                ) : null}
              </div>
            </div>
          ) : hasActiveFilters ? (
            <div className="search-active-chips">
              {selectedGenreName ? (
                <button
                  type="button"
                  className="library-chip"
                  onClick={() => setSelectedGenreId("", { replace: true })}
                >
                  <span>{selectedGenreName}</span>
                  <span className="library-chip-close" aria-hidden="true"><X size={13} /></span>
                </button>
              ) : null}
              {cleanYear ? (
                <button
                  type="button"
                  className="library-chip"
                  onClick={() => setYearFilter("")}
                >
                  <span>{cleanYear} год</span>
                  <span className="library-chip-close" aria-hidden="true"><X size={13} /></span>
                </button>
              ) : null}
              {clubStatus !== "all" ? (
                <button
                  type="button"
                  className="library-chip"
                  onClick={() => setClubStatus("all")}
                >
                  <span>{clubStatus === "planned" ? "К просмотру" : "Просмотренные"}</span>
                  <span className="library-chip-close" aria-hidden="true"><X size={13} /></span>
                </button>
              ) : null}
              {activeFilterCount > 1 ? (
                <button type="button" className="library-chip-reset" onClick={handleResetFilters}>
                  Сбросить все
                </button>
              ) : null}
            </div>
          ) : null}

          {showScopeBar ? (
            <div className="search-tabs-bar">
              <div className="search-seg-tabs" role="tablist" aria-label="Категории результатов">
                <button
                  type="button"
                  role="tab"
                  aria-selected={scope === "all"}
                  className="search-seg-tab"
                  onClick={() => setScope("all")}
                >
                  Все
                </button>
                {(totalClubCount > 0 || scope === "club") ? (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={scope === "club"}
                    className="search-seg-tab"
                    onClick={() => setScope("club")}
                  >
                    В клубе
                  </button>
                ) : null}
                {hasTmdbToken ? (
                  <>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={scope === "tmdb"}
                      className="search-seg-tab"
                      onClick={() => setScope("tmdb")}
                    >
                      Фильмы
                    </button>
                    {trimmed.length >= 2 && (tmdbPeople.length > 0 || scope === "people") ? (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={scope === "people"}
                        className="search-seg-tab"
                        onClick={() => setScope("people")}
                      >
                        Персоны
                      </button>
                    ) : null}
                  </>
                ) : null}
              </div>

              {scope !== "people" ? renderViewSwitch() : null}
            </div>
          ) : null}
        </header>

        <div className="search-body">
          {!isResultsMode ? (
            <>
              {/* Recent Queries */}
              {recentQueries.length > 0 ? (
                <section className="search-section" aria-label="Недавние запросы">
                  <div className="search-section-head">
                    <h2 className="search-section-title">Недавние</h2>
                    <button
                      type="button"
                      className="search-text-link"
                      onClick={() => setRecentQueries(clearRecentLookupQueries())}
                    >
                      Очистить
                    </button>
                  </div>
                  <div className="search-recent-row">
                    {recentQueries.map((item) => (
                      <button
                        key={item}
                        type="button"
                        className="search-recent-pill"
                        onClick={() => {
                          setQuery(item);
                          setRecentQueries(saveRecentLookupQuery(item));
                        }}
                      >
                        <Clock size={13} aria-hidden="true" />
                        <span>{item}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Genres Browse Grid (Apple TV / Netflix style) */}
              <section className="search-section" aria-label="Поиск по жанрам">
                <div className="search-section-head">
                  <h2 className="search-section-title">Жанры</h2>
                </div>
                <div className="search-genres-grid">
                  {TMDB_DISCOVER_GENRES.map((genre) => (
                    <button
                      key={genre.id}
                      type="button"
                      className={`search-genre-card tone-${genre.tone}`}
                      onClick={() => handleGenreToggle(genre.id)}
                    >
                      <span>{genre.name}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Trending Shelf (HomePage style) */}
              {hasTmdbToken && (trendingMovies.length > 0 || browseLoading) ? (
                <section className="search-section" aria-label="Сейчас в тренде">
                  <div className="search-section-head">
                    <h2 className="search-section-title">Сейчас в тренде</h2>
                    {trendingMovies.length > 0 ? (
                      <ShelfArrows scrollRef={trendingStripRef} label="Прокрутка трендов" />
                    ) : null}
                  </div>
                  {browseLoading && !trendingMovies.length ? (
                    <div className="search-poster-strip">
                      {Array.from({ length: 7 }).map((_, idx) => (
                        <div key={idx} className="search-skeleton-poster" aria-hidden="true" />
                      ))}
                    </div>
                  ) : (
                    <div ref={trendingStripRef} className="search-poster-strip">
                      {trendingMovies.map((movie) => {
                        const clubMatch = clubByTmdbId.get(movie.id) || null;
                        const avg = clubMatch && clubMatch.status !== "planned" ? getAverageRating(clubMatch) : 0;
                        return (
                          <PosterCard
                            key={movie.id}
                            className="search-strip-card"
                            title={movie.title}
                            subtitle={movie.year || "Фильм"}
                            poster={movie.poster}
                            rating={avg > 0 ? avg : movie.rating}
                            badgeTag={clubMatch ? (clubMatch.status === "planned" ? "В плане" : "В клубе") : ""}
                            tmdbSettings={tmdbSettings}
                            tmdbMovie={movie}
                            clubMovie={clubMatch}
                            onClick={() => (clubMatch ? handleOpenClubMovie(clubMatch.id) : handleOpenExternalMovie(movie))}
                            onStatusSuccess={handleStatusSuccess}
                          />
                        );
                      })}
                    </div>
                  )}
                </section>
              ) : null}

              {/* Popular Grid or Club Fallback */}
              {hasTmdbToken ? (
                popularMovies.length > 0 || browseLoading ? (
                  <section className="search-section" aria-label="Популярные фильмы">
                    <div className="search-section-head">
                      <h2 className="search-section-title">Популярное</h2>
                    </div>
                    {browseLoading && !popularMovies.length ? (
                      <div className="search-poster-grid">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <div key={idx} className="search-skeleton-poster" aria-hidden="true" />
                        ))}
                      </div>
                    ) : (
                      <div className="search-poster-grid">
                        {popularMovies.map((movie) => {
                          const clubMatch = clubByTmdbId.get(movie.id) || null;
                          const avg = clubMatch && clubMatch.status !== "planned" ? getAverageRating(clubMatch) : 0;
                          return (
                            <PosterCard
                              key={movie.id}
                              title={movie.title}
                              subtitle={movie.year || "Фильм"}
                              poster={movie.poster}
                              rating={avg > 0 ? avg : movie.rating}
                              badgeTag={clubMatch ? (clubMatch.status === "planned" ? "В плане" : "В клубе") : ""}
                              tmdbSettings={tmdbSettings}
                              tmdbMovie={movie}
                              clubMovie={clubMatch}
                              onClick={() => (clubMatch ? handleOpenClubMovie(clubMatch.id) : handleOpenExternalMovie(movie))}
                              onStatusSuccess={handleStatusSuccess}
                            />
                          );
                        })}
                      </div>
                    )}
                  </section>
                ) : null
              ) : (
                <section className="search-section" aria-label="Коллекция клуба">
                  <div className="search-section-head">
                    <h2 className="search-section-title">В коллекции клуба</h2>
                  </div>
                  {fallbackClubMovies.length ? renderClubCollection(fallbackClubMovies) : (
                    <p className="panel-hint">Добавьте токен TMDB в настройках, чтобы искать фильмы по мировой базе.</p>
                  )}
                </section>
              )}
            </>
          ) : (
            <>
              <p role="status" className="visually-hidden">
                {tmdbLoading
                  ? "Идёт поиск..."
                  : `В клубе: ${clubMovies.length}, найдено фильмов: ${tmdbTotalResults}, персоны: ${tmdbPeople.length}`}
              </p>

              {/* Members preset directory */}
              {isMembersPreset ? (
                <section className="search-section" aria-label="Участники клуба">
                  <div className="search-section-head">
                    <div className="search-section-heading">
                      <h2 className="search-section-title">Участники</h2>
                      <span className="search-section-count">{users.length}</span>
                    </div>
                  </div>
                  {!currentUser ? (
                    <div className="library-empty">
                      <div className="library-empty-icon" aria-hidden="true"><Users size={24} /></div>
                      <h2>Войдите в аккаунт</h2>
                      <p>Список участников доступен только участникам клуба.</p>
                      <button type="button" className="movie-action-pill movie-action-pill-primary" onClick={() => setAuthOpen(true)}>
                        Войти
                      </button>
                    </div>
                  ) : users.length > 0 ? (
                    <div className="search-portrait-grid">
                      {users.map((user) => (
                        <button
                          key={user.id}
                          type="button"
                          className="search-portrait-tile"
                          onClick={() => openProfilePage(user.id)}
                        >
                          <UserAvatar user={user} size="xl" className="search-member-avatar" />
                          <strong>{getUserLabel(user)}</strong>
                          <span>{user.roleView === "admin" ? "Админ" : "Участник"}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="panel-hint">Участники пока не найдены.</p>
                  )}
                </section>
              ) : null}

              {/* Popular Actors / People preset directory */}
              {isPeoplePreset && hasTmdbToken ? (
                <section className="search-section" aria-label="Актёры">
                  <div className="search-section-head">
                    <div className="search-section-heading">
                      <h2 className="search-section-title">Актёры</h2>
                    </div>
                  </div>
                  {tmdbError ? (
                    <div className="search-error-banner" role="alert">
                      <span>{tmdbError}</span>
                      <button type="button" className="library-control-btn" onClick={() => setRetryTick((t) => t + 1)}>
                        <RotateCcw size={14} aria-hidden="true" />
                        <span>Повторить</span>
                      </button>
                    </div>
                  ) : tmdbLoading ? (
                    <p className="panel-hint">Загрузка...</p>
                  ) : tmdbPeople.length > 0 ? (
                    <>
                      <div className="search-portrait-grid">
                        {tmdbPeople.map((person) => (
                          <PersonPortraitTile
                            key={person.id}
                            person={person}
                            tmdbSettings={tmdbSettings}
                            onOpen={handleOpenPerson}
                          />
                        ))}
                      </div>
                      {tmdbPage < tmdbTotalPages ? (
                        <div className="search-more-wrap">
                          <button
                            type="button"
                            className="search-more-btn"
                            disabled={tmdbLoadingMore}
                            onClick={handleLoadMoreTmdb}
                          >
                            {tmdbLoadingMore ? (
                              <>
                                <Loader2 size={15} className="search-spin" aria-hidden="true" />
                                <span>Загрузка...</span>
                              </>
                            ) : (
                              <span>Показать ещё</span>
                            )}
                          </button>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="library-empty">
                      <div className="library-empty-icon" aria-hidden="true"><User size={24} /></div>
                      <h2>Актёры не найдены</h2>
                    </div>
                  )}
                </section>
              ) : null}

              {/* Club Movies (explicit "В клубе" tab or fallback when no external matches) */}
              {!isDirectoryPreset && clubMovies.length > 0 && (
                scope === "club"
                || (scope === "all" && (!hasTmdbToken || (!tmdbLoading && visibleTmdbList.length === 0)))
              ) ? (
                <section className="search-section" aria-label={scope === "club" ? "В клубе" : "Фильмы"}>
                  <div className="search-section-head">
                    <div className="search-section-heading">
                      <h2 className="search-section-title">{scope === "club" ? "В клубе" : "Фильмы"}</h2>
                      <span className="search-section-count">{clubMovies.length}</span>
                    </div>
                  </div>
                  {renderClubCollection(clubMovies)}
                </section>
              ) : null}

              {/* People (Shelf on All, Grid on People tab) */}
              {!isDirectoryPreset && hasTmdbToken && (scope === "all" || scope === "people") && tmdbPeople.length > 0 ? (
                <section className="search-section" aria-label="Персоны">
                  <div className="search-section-head">
                    <div className="search-section-heading">
                      <h2 className="search-section-title">Персоны</h2>
                      <span className="search-section-count">{tmdbPeople.length}</span>
                    </div>
                    {scope === "all" ? (
                      <ShelfArrows scrollRef={peopleStripRef} label="Прокрутка персон" />
                    ) : null}
                  </div>
                  {scope === "all" ? (
                    <div ref={peopleStripRef} className="search-portrait-strip">
                      {tmdbPeople.map((person) => (
                        <PersonPortraitTile
                          key={person.id}
                          person={person}
                          tmdbSettings={tmdbSettings}
                          onOpen={handleOpenPerson}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="search-portrait-grid">
                      {tmdbPeople.map((person) => (
                        <PersonPortraitTile
                          key={person.id}
                          person={person}
                          tmdbSettings={tmdbSettings}
                          onOpen={handleOpenPerson}
                        />
                      ))}
                    </div>
                  )}
                </section>
              ) : null}

              {/* Club Participants */}
              {!isDirectoryPreset && scope === "all" && clubUsers.length > 0 ? (
                <section className="search-section" aria-label="Участники клуба">
                  <div className="search-section-head">
                    <div className="search-section-heading">
                      <h2 className="search-section-title">Участники</h2>
                      <span className="search-section-count">{clubUsers.length}</span>
                    </div>
                  </div>
                  <div className="search-portrait-strip">
                    {clubUsers.map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        className="search-portrait-tile"
                        onClick={() => openProfilePage(user.id)}
                      >
                        <UserAvatar user={user} size="xl" className="search-member-avatar" />
                        <strong>{getUserLabel(user)}</strong>
                        <span>{user.roleView === "admin" ? "Админ" : "Участник"}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* TMDB Movies */}
              {!isDirectoryPreset && hasTmdbToken
                && (scope === "all" || scope === "tmdb")
                && (trimmed.length >= 2 || Boolean(selectedGenreId) || Boolean(activePreset) || Boolean(cleanYear))
                && (scope === "tmdb" || tmdbError || tmdbLoading || visibleTmdbList.length > 0) ? (
                <section className="search-section" aria-label="Фильмы">
                  <div className="search-section-head">
                    <div className="search-section-heading">
                      <h2 className="search-section-title">
                        {trimmed
                          ? "Фильмы"
                          : (selectedGenreName || activePresetLabel || `Фильмы ${cleanYear} года`)}
                      </h2>
                      {trimmed && tmdbTotalResults > 0 && tmdbTotalResults < 1000 ? (
                        <span className="search-section-count">{tmdbTotalResults.toLocaleString("ru-RU")}</span>
                      ) : null}
                    </div>
                    {!showScopeBar ? renderViewSwitch() : null}
                  </div>

                  {tmdbError ? (
                    <div className="search-error-banner" role="alert">
                      <span>{tmdbError}</span>
                      <button
                        type="button"
                        className="library-control-btn"
                        onClick={() => setRetryTick((t) => t + 1)}
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                        <span>Повторить</span>
                      </button>
                    </div>
                  ) : tmdbLoading ? (
                    <div className="search-poster-grid">
                      {Array.from({ length: 12 }).map((_, idx) => (
                        <div key={idx} className="search-skeleton-poster" aria-hidden="true" />
                      ))}
                    </div>
                  ) : visibleTmdbList.length > 0 ? (
                    <>
                      {renderTmdbCollection(visibleTmdbList)}
                      {tmdbPage < tmdbTotalPages ? (
                        <div className="search-more-wrap">
                          <button
                            type="button"
                            className="search-more-btn"
                            disabled={tmdbLoadingMore}
                            onClick={handleLoadMoreTmdb}
                          >
                            {tmdbLoadingMore ? (
                              <>
                                <Loader2 size={15} className="search-spin" aria-hidden="true" />
                                <span>Загрузка...</span>
                              </>
                            ) : (
                              <span>Показать ещё</span>
                            )}
                          </button>
                        </div>
                      ) : null}
                    </>
                  ) : scope === "tmdb" ? (
                    <div className="library-empty">
                      <div className="library-empty-icon" aria-hidden="true"><Film size={24} /></div>
                      <h2>Фильмы не найдены</h2>
                      <p>Попробуйте изменить запрос или сбросить фильтры.</p>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* Empty states */}
              {scope === "club" && clubMovies.length === 0 ? (
                <div className="library-empty">
                  <div className="library-empty-icon" aria-hidden="true"><Film size={24} /></div>
                  <h2>В коллекции клуба нет совпадений</h2>
                  <p>Попробуйте ослабить фильтры или поискать по всему каталогу.</p>
                  {hasTmdbToken ? (
                    <button type="button" className="library-control-btn" onClick={() => setScope("tmdb")}>
                      Искать все фильмы
                    </button>
                  ) : null}
                </div>
              ) : null}

              {scope === "people" && !tmdbLoading && tmdbPeople.length === 0 ? (
                <div className="library-empty">
                  <div className="library-empty-icon" aria-hidden="true"><User size={24} /></div>
                  <h2>Персоны не найдены</h2>
                  <p>По запросу «{trimmed}» актёров и режиссёров не найдено.</p>
                </div>
              ) : null}

              {!isDirectoryPreset && scope === "all" && !tmdbLoading && !tmdbError && !hasAnyResults ? (
                <div className="library-empty">
                  <div className="library-empty-icon" aria-hidden="true"><Search size={24} /></div>
                  <h2>Ничего не найдено</h2>
                  <p>
                    {trimmed && trimmed.length < 2 && hasTmdbToken
                      ? "Введите хотя бы 2 символа для поиска."
                      : "Попробуйте другой запрос или сбросьте фильтры."}
                  </p>
                  {hasActiveFilters ? (
                    <button type="button" className="library-control-btn" onClick={handleResetFilters}>
                      Сбросить фильтры
                    </button>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      <TmdbMoviePreviewDialog
        movie={previewMovie}
        clubMovie={previewMovie ? (clubByTmdbId.get(previewMovie.id) || null) : null}
        onClose={() => setPreviewMovie(null)}
        onOpenClub={handleOpenClubMovie}
        onOpenPerson={handleOpenPerson}
        onProposeSuccess={(title) => {
          setRecentQueries(saveRecentLookupQuery(title));
        }}
      />
    </main>
  );
}
