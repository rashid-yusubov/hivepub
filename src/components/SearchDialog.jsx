import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Clock, Film, Plus, Search, Star, User, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  fetchTmdbMovieDetails,
  getRecentLookupQueries,
  resolveTmdbPosterUrl,
  saveRecentLookupQuery,
  searchTmdbMulti
} from "../lib/tmdb";
import { getAverageRating, getRatingToneClass, getUserLabel } from "../lib/utils";
import { UserAvatar } from "./UserAvatar";

function getDepartmentLabel(dept) {
  switch (dept) {
    case "Acting":
      return "Актёр";
    case "Directing":
      return "Режиссёр";
    case "Writing":
      return "Сценарист";
    case "Production":
      return "Продюсер";
    default:
      return dept || "Кинематографист";
  }
}

export function SearchDialog() {
  const {
    currentUser,
    users,
    movies,
    tmdbSettings,
    setTmdbSettings,
    commandSearchOpen,
    setCommandSearchOpen,
    openMoviePage,
    openProfilePage,
    openPersonPage,
    saveMovie,
    setAddMovieState,
    setAuthOpen,
    showToast
  } = useApp();

  const [query, setQuery] = useState("");
  const [tmdbResults, setTmdbResults] = useState({ movies: [], people: [] });
  const [tmdbLoading, setTmdbLoading] = useState(false);
  const [proposingId, setProposingId] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentQueries, setRecentQueries] = useState(() => getRecentLookupQueries());

  const inputRef = useRef(null);

  // Global Ctrl+K / Cmd+K shortcut (works on both EN and RU keyboard layouts)
  useEffect(() => {
    const handleGlobalKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === "KeyK" || event.key.toLowerCase() === "k" || event.key.toLowerCase() === "л")) {
        event.preventDefault();
        event.stopPropagation();
        setCommandSearchOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", handleGlobalKeyDown, true);
    return () => document.removeEventListener("keydown", handleGlobalKeyDown, true);
  }, [setCommandSearchOpen]);

  // Focus input & reset state when opened
  useEffect(() => {
    if (commandSearchOpen) {
      setRecentQueries(getRecentLookupQueries());
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      setQuery("");
      setTmdbResults({ movies: [], people: [] });
      setTmdbLoading(false);
    }
  }, [commandSearchOpen]);

  const trimmed = query.trim();

  // Instant local search: club movies
  const clubMovies = useMemo(() => {
    if (!trimmed) return [];
    const q = trimmed.toLowerCase();
    return movies
      .filter((m) =>
        [m.title, m.originalTitle, m.director, m.genre, m.year]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [movies, trimmed]);

  // Instant local search: club participants (authenticated only)
  const clubUsers = useMemo(() => {
    if (!currentUser || !trimmed) return [];
    const q = trimmed.toLowerCase();
    return users
      .filter((u) => {
        const label = getUserLabel(u).toLowerCase();
        const email = String(u.email || "").toLowerCase();
        return label.includes(q) || email.includes(q);
      })
      .slice(0, 5);
  }, [currentUser, users, trimmed]);

  // Debounced TMDB multi search
  useEffect(() => {
    if (!commandSearchOpen || trimmed.length < 2 || !tmdbSettings?.tmdbToken) {
      setTmdbResults({ movies: [], people: [] });
      setTmdbLoading(false);
      return undefined;
    }

    let cancelled = false;
    setTmdbLoading(true);

    const timerId = window.setTimeout(async () => {
      try {
        const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));
        const data = await searchTmdbMulti(trimmed, tmdbSettings, onProxy);
        if (!cancelled) {
          setTmdbResults(data);
        }
      } catch {
        if (!cancelled) setTmdbResults({ movies: [], people: [] });
      } finally {
        if (!cancelled) setTmdbLoading(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [commandSearchOpen, trimmed, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, setTmdbSettings]);

  const clubTmdbIds = useMemo(() => {
    const set = new Set();
    for (const m of movies) {
      if (m.tmdbId) set.add(String(m.tmdbId));
    }
    return set;
  }, [movies]);

  const externalTmdbMovies = useMemo(
    () => tmdbResults.movies.filter((m) => !clubTmdbIds.has(String(m.id))),
    [tmdbResults.movies, clubTmdbIds]
  );

  // Flat list of selectable items for keyboard navigation
  const flatItems = useMemo(() => {
    const list = [];
    for (const m of clubMovies) list.push({ type: "club-movie", id: `cm-${m.id}`, data: m });
    for (const u of clubUsers) list.push({ type: "club-user", id: `cu-${u.id}`, data: u });
    for (const p of tmdbResults.people) list.push({ type: "tmdb-person", id: `tp-${p.id}`, data: p });
    for (const m of externalTmdbMovies) list.push({ type: "tmdb-movie", id: `tm-${m.id}`, data: m });
    return list;
  }, [clubMovies, clubUsers, tmdbResults.people, externalTmdbMovies]);

  useEffect(() => {
    setActiveIndex(0);
  }, [trimmed, flatItems.length]);

  const closeSearch = () => setCommandSearchOpen(false);

  const handleProposeTmdbMovie = async (tmdbMovie, e) => {
    e?.stopPropagation();
    if (!currentUser) {
      closeSearch();
      setAuthOpen(true);
      return;
    }
    if (proposingId) return;
    setProposingId(tmdbMovie.id);
    try {
      const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));
      const details = await fetchTmdbMovieDetails(tmdbMovie.id, tmdbSettings, onProxy);
      if (!details) {
        showToast("Не удалось получить данные фильма из TMDB.", "error", "movieAdd");
        return;
      }
      const ok = await saveMovie({
        mode: "create",
        data: { ...details, status: "planned" }
      });
      if (ok) {
        saveRecentLookupQuery(tmdbMovie.title);
        closeSearch();
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Ошибка при добавлении фильма.", "error", "movieAdd");
    } finally {
      setProposingId("");
    }
  };

  const activateItem = (item) => {
    if (!item) return;
    if (trimmed) saveRecentLookupQuery(trimmed);

    if (item.type === "club-movie") {
      closeSearch();
      openMoviePage(item.data.id);
    } else if (item.type === "club-user") {
      closeSearch();
      openProfilePage(item.data.id);
    } else if (item.type === "tmdb-person") {
      closeSearch();
      openPersonPage(item.data.id);
    } else if (item.type === "tmdb-movie") {
      void handleProposeTmdbMovie(item.data);
    }
  };

  const handleInputKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeSearch();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (flatItems.length) setActiveIndex((prev) => (prev + 1) % flatItems.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (flatItems.length) setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      return;
    }
    if (e.key === "Enter" && flatItems.length) {
      e.preventDefault();
      activateItem(flatItems[activeIndex] || flatItems[0]);
    }
  };

  let runningIdx = 0;

  return (
    <AnimatePresence>
      {commandSearchOpen ? (
        <motion.div
          key="spotlight-backdrop"
          className="spotlight-backdrop"
          onMouseDown={closeSearch}
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
        >
          <motion.div
            key="spotlight-dialog"
            className="spotlight-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Поиск по сайту и TMDB"
            onMouseDown={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: -10, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
        <div className="spotlight-input-row">
          <Search size={18} className="spotlight-search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="spotlight-input"
            placeholder="Поиск фильмов, актёров, режиссёров..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            autoComplete="off"
            spellCheck={false}
          />
          {query ? (
            <button
              type="button"
              className="spotlight-clear-btn"
              aria-label="Очистить"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              <X size={15} />
            </button>
          ) : (
            <kbd className="spotlight-kbd">Esc</kbd>
          )}
        </div>

        {(trimmed || recentQueries.length > 0) ? (
        <div className="spotlight-body">
          {!trimmed ? (
            <div className="spotlight-empty-hints">
              <div className="spotlight-group">
                <div className="spotlight-group-label">Недавние запросы</div>
                {recentQueries.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="spotlight-row"
                    onClick={() => {
                      setQuery(item);
                      inputRef.current?.focus();
                    }}
                  >
                    <Clock size={15} className="spotlight-row-icon" aria-hidden="true" />
                    <span className="spotlight-row-title">{item}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {clubMovies.length > 0 ? (
                <div className="spotlight-group">
                  <div className="spotlight-group-label">В коллекции клуба</div>
                  {clubMovies.map((movie) => {
                    const idx = runningIdx++;
                    const posterUrl = movie.poster ? resolveTmdbPosterUrl(movie.poster, tmdbSettings) : "";
                    const isPlanned = movie.status === "planned";
                    const avg = isPlanned ? 0 : getAverageRating(movie);
                    return (
                      <button
                        key={movie.id}
                        type="button"
                        className={`spotlight-row${activeIndex === idx ? " is-active" : ""}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => activateItem({ type: "club-movie", data: movie })}
                      >
                        <div className="spotlight-thumb">
                          {posterUrl ? <img src={posterUrl} alt="" loading="lazy" /> : <Film size={15} />}
                        </div>
                        <div className="spotlight-row-copy">
                          <strong>{movie.title}</strong>
                          <span>{[movie.year, movie.director || movie.genre].filter(Boolean).join(" • ")}</span>
                        </div>
                        <span className={`spotlight-badge ${!isPlanned && avg > 0 ? getRatingToneClass(avg) : ""}`}>
                          {isPlanned ? (
                            "К просмотру"
                          ) : avg > 0 ? (
                            <>
                              <Star size={11} fill="currentColor" aria-hidden="true" />
                              <span>{avg.toFixed(1)}</span>
                            </>
                          ) : (
                            "Просмотрено"
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {clubUsers.length > 0 ? (
                <div className="spotlight-group">
                  <div className="spotlight-group-label">Участники клуба</div>
                  {clubUsers.map((user) => {
                    const idx = runningIdx++;
                    const label = getUserLabel(user);
                    return (
                      <button
                        key={user.id}
                        type="button"
                        className={`spotlight-row${activeIndex === idx ? " is-active" : ""}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => activateItem({ type: "club-user", data: user })}
                      >
                        <UserAvatar user={user} size="sm" />
                        <div className="spotlight-row-copy">
                          <strong>{label}</strong>
                          <span>{user.roleView === "admin" ? "Администратор" : "Участник клуба"}</span>
                        </div>
                        <span className="spotlight-badge">Профиль</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {tmdbResults.people.length > 0 ? (
                <div className="spotlight-group">
                  <div className="spotlight-group-label">Актёры и режиссёры (TMDB)</div>
                  {tmdbResults.people.map((person) => {
                    const idx = runningIdx++;
                    const photoUrl = person.profile ? resolveTmdbPosterUrl(person.profile, tmdbSettings) : "";
                    return (
                      <button
                        key={person.id}
                        type="button"
                        className={`spotlight-row${activeIndex === idx ? " is-active" : ""}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => activateItem({ type: "tmdb-person", data: person })}
                      >
                        <div className="spotlight-thumb spotlight-thumb-round">
                          {photoUrl ? <img src={photoUrl} alt="" loading="lazy" /> : <User size={15} />}
                        </div>
                        <div className="spotlight-row-copy">
                          <strong>{person.name}</strong>
                          <span>{getDepartmentLabel(person.department)}</span>
                        </div>
                        <span className="spotlight-badge">Персона</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {externalTmdbMovies.length > 0 ? (
                <div className="spotlight-group">
                  <div className="spotlight-group-label">Найдено в TMDB</div>
                  {externalTmdbMovies.map((tmdbMovie) => {
                    const idx = runningIdx++;
                    const posterUrl = tmdbMovie.poster ? resolveTmdbPosterUrl(tmdbMovie.poster, tmdbSettings) : "";
                    const isBusy = proposingId === tmdbMovie.id;
                    return (
                      <div
                        key={tmdbMovie.id}
                        role="button"
                        tabIndex={0}
                        className={`spotlight-row${activeIndex === idx ? " is-active" : ""}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => void handleProposeTmdbMovie(tmdbMovie)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            void handleProposeTmdbMovie(tmdbMovie);
                          }
                        }}
                      >
                        <div className="spotlight-thumb">
                          {posterUrl ? <img src={posterUrl} alt="" loading="lazy" /> : <Film size={15} />}
                        </div>
                        <div className="spotlight-row-copy">
                          <strong>{tmdbMovie.title}</strong>
                          <span>{tmdbMovie.year || "Фильм"}</span>
                        </div>
                        <button
                          type="button"
                          className="spotlight-propose-btn"
                          disabled={isBusy}
                          onClick={(e) => void handleProposeTmdbMovie(tmdbMovie, e)}
                        >
                          <Plus size={13} aria-hidden="true" />
                          <span>{isBusy ? "Добавление..." : "Предложить"}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {tmdbLoading ? (
                <div className="spotlight-status">Поиск в TMDB...</div>
              ) : flatItems.length === 0 ? (
                <div className="spotlight-status">Ничего не найдено по запросу «{trimmed}».</div>
              ) : null}
            </>
          )}
        </div>
        ) : null}

        {currentUser ? (
          <div className="spotlight-footer">
            <span className="spotlight-footer-hint">Нет в списке?</span>
            <button
              type="button"
              className="spotlight-manual-btn"
              onClick={() => {
                closeSearch();
                setAddMovieState({ open: true, stage: "form" });
              }}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Добавить вручную</span>
            </button>
          </div>
        ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
