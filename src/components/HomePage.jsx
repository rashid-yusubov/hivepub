import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, ExternalLink, Film, Play, Plus, Star } from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchTmdbMoviePageExtras, resolveTmdbPosterUrl, searchTmdbMovies } from "../lib/tmdb";
import { formatDate, formatRuntime, getAverageRating, getRatingToneClass, getUserLabel } from "../lib/utils";
import { focusSidebar, isEditableTarget } from "../hooks/useKeyboardNavigation";
import { ModalDialog, ModalHeader } from "./ModalDialog";
import { UserAvatar } from "./UserAvatar";
import { UserHoverCard } from "./UserHoverCard";

function RecentMovieTile({ movie, tmdbSettings, onOpen }) {
  const [posterFailed, setPosterFailed] = useState(false);
  const posterUrl = movie.poster ? resolveTmdbPosterUrl(movie.poster, tmdbSettings) : "";
  const avg = getAverageRating(movie);

  return (
    <button className="home-recent-card" type="button" onClick={() => onOpen(movie.id)}>
      <div className={`poster-slot home-recent-poster${!posterUrl || posterFailed ? " poster-placeholder" : ""}`}>
        {posterUrl && !posterFailed ? (
          <img
            src={posterUrl}
            alt={`Постер: ${movie.title}`}
            loading="lazy"
            onError={() => setPosterFailed(true)}
          />
        ) : (
          <Film size={28} aria-hidden="true" />
        )}
        {avg > 0 ? (
          <span className={`profile-movie-badge ${getRatingToneClass(avg)}`}>
            <Star size={11} fill="currentColor" aria-hidden="true" />
            <span>{avg.toFixed(1)}</span>
          </span>
        ) : null}
      </div>
      <div className="home-recent-meta">
        <strong title={movie.title}>{movie.title}</strong>
        <span>
          {[movie.year, movie.watchedOn ? formatDate(movie.watchedOn) : ""].filter(Boolean).join(" • ") || "Просмотрено"}
        </span>
      </div>
    </button>
  );
}

export function HomePage() {
  const {
    currentUser,
    isAdmin,
    users,
    movies,
    tmdbSettings,
    setTmdbSettings,
    setActiveTab,
    openMoviePage,
    setCommandSearchOpen,
    setAuthOpen,
    markMovieWatched
  } = useApp();

  const plannedMovies = useMemo(
    () => movies.filter((m) => m.status === "planned"),
    [movies]
  );

  const recentWatched = useMemo(() => {
    return movies
      .filter((m) => m.status !== "planned")
      .slice()
      .sort((a, b) => String(b.watchedOn || "").localeCompare(String(a.watchedOn || "")))
      .slice(0, 14);
  }, [movies]);

  const [slideIndex, setSlideIndex] = useState(0);
  const [extrasByMovieId, setExtrasByMovieId] = useState({});
  const [posterFailed, setPosterFailed] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const recentStripRef = useRef(null);

  const safeIndex = plannedMovies.length ? ((slideIndex % plannedMovies.length) + plannedMovies.length) % plannedMovies.length : 0;
  const activeMovie = plannedMovies[safeIndex] || null;

  useEffect(() => {
    setPosterFailed(false);
    setTrailerOpen(false);
  }, [activeMovie?.id]);

  useEffect(() => {
    if (!activeMovie || !tmdbSettings?.tmdbToken || extrasByMovieId[activeMovie.id]) return undefined;

    let cancelled = false;
    const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));

    (async () => {
      try {
        let targetTmdbId = activeMovie.tmdbId;
        if (!targetTmdbId && activeMovie.title) {
          const results = await searchTmdbMovies(activeMovie.title, tmdbSettings, onProxy);
          if (cancelled || !results.length) return;
          const exactYear = activeMovie.year ? results.find((r) => r.year === String(activeMovie.year)) : null;
          targetTmdbId = String((exactYear || results[0]).id || "");
        }
        if (!targetTmdbId || cancelled) return;
        const data = await fetchTmdbMoviePageExtras(targetTmdbId, tmdbSettings, onProxy);
        if (!cancelled && data) {
          setExtrasByMovieId((prev) => ({ ...prev, [activeMovie.id]: data }));
        }
      } catch {
        // Ignore non-critical TMDB extras errors
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeMovie?.id, activeMovie?.tmdbId, activeMovie?.title, activeMovie?.year, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, extrasByMovieId, setTmdbSettings]);

  const goPrev = () => {
    if (plannedMovies.length <= 1) return;
    setSlideIndex((prev) => (prev - 1 + plannedMovies.length) % plannedMovies.length);
  };

  const goNext = () => {
    if (plannedMovies.length <= 1) return;
    setSlideIndex((prev) => (prev + 1) % plannedMovies.length);
  };

  const scrollRecent = (direction) => {
    if (!recentStripRef.current) return;
    const amount = Math.max(320, recentStripRef.current.clientWidth * 0.75);
    recentStripRef.current.scrollBy({
      left: direction * amount,
      behavior: "smooth"
    });
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (trailerOpen || isEditableTarget(event.target)) return;

      const sidebar = document.getElementById("app-sidebar");
      if (sidebar && sidebar.contains(document.activeElement)) return;

      const active = document.activeElement;
      const recentCards = Array.from(document.querySelectorAll(".home-recent-strip .home-recent-card"));
      const bannerButtons = Array.from(document.querySelectorAll(".home-slider-actions .movie-action-pill"));
      const sectionButtons = Array.from(document.querySelectorAll(".home-section-controls button"));
      const sliderEl = document.querySelector(".home-slider");

      const inRecent = active ? recentCards.indexOf(active) : -1;
      const inBannerBtns = active ? bannerButtons.indexOf(active) : -1;
      const inSectionBtns = active ? sectionButtons.indexOf(active) : -1;

      if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
        const dir = event.code === "ArrowRight" ? 1 : -1;

        if (inRecent !== -1) {
          event.preventDefault();
          if (dir === -1 && inRecent === 0) {
            focusSidebar();
            return;
          }
          const nextIdx = Math.max(0, Math.min(recentCards.length - 1, inRecent + dir));
          const target = recentCards[nextIdx];
          target?.focus();
          target?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
          return;
        }

        if (inBannerBtns !== -1) {
          event.preventDefault();
          if (dir === -1 && inBannerBtns === 0) {
            focusSidebar();
            return;
          }
          const nextIdx = Math.max(0, Math.min(bannerButtons.length - 1, inBannerBtns + dir));
          bannerButtons[nextIdx]?.focus();
          return;
        }

        if (inSectionBtns !== -1) {
          event.preventDefault();
          if (dir === -1 && inSectionBtns === 0) {
            focusSidebar();
            return;
          }
          const nextIdx = Math.max(0, Math.min(sectionButtons.length - 1, inSectionBtns + dir));
          sectionButtons[nextIdx]?.focus();
          return;
        }

        if (plannedMovies.length > 1) {
          event.preventDefault();
          setSlideIndex((prev) => (prev + dir + plannedMovies.length) % plannedMovies.length);
        }
        return;
      }

      if (event.code === "ArrowDown") {
        if (inRecent !== -1) return;
        event.preventDefault();
        if (inBannerBtns === -1 && inSectionBtns === -1 && bannerButtons.length) {
          bannerButtons[0]?.focus();
        } else if (inBannerBtns !== -1 && sectionButtons.length) {
          sectionButtons[sectionButtons.length - 1]?.focus();
        } else if (recentCards.length) {
          recentCards[0]?.focus();
          recentCards[0]?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
        }
        return;
      }

      if (event.code === "ArrowUp") {
        if (inRecent !== -1) {
          event.preventDefault();
          if (sectionButtons.length) {
            sectionButtons[sectionButtons.length - 1]?.focus();
          } else if (bannerButtons.length) {
            bannerButtons[0]?.focus();
          } else {
            sliderEl?.focus();
          }
          return;
        }
        if (inSectionBtns !== -1) {
          event.preventDefault();
          if (bannerButtons.length) bannerButtons[0]?.focus();
          else sliderEl?.focus();
          document.querySelector(".board")?.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        if (inBannerBtns !== -1) {
          event.preventDefault();
          sliderEl?.focus();
          return;
        }
      }

      if (event.code === "Enter" && (active === document.body || active === sliderEl)) {
        const current = plannedMovies[safeIndex];
        if (current) {
          event.preventDefault();
          openMoviePage(current.id);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [plannedMovies, safeIndex, trailerOpen, openMoviePage]);

  const activeExtras = activeMovie ? extrasByMovieId[activeMovie.id] || null : null;
  const activePosterUrl = activeMovie?.poster ? resolveTmdbPosterUrl(activeMovie.poster, tmdbSettings) : "";
  const proposerUser = activeMovie?.createdBy ? users.find((u) => u.id === activeMovie.createdBy) : null;
  const proposerLabel = activeMovie ? (proposerUser ? getUserLabel(proposerUser) : activeMovie.createdByLabel) : "";
  const runtimeLabel = activeMovie ? formatRuntime(activeMovie.runtime) : "";

  return (
    <main className="board home-board">
      <div className="home-page-wrap">
        <section className="home-hero-section" aria-label="К просмотру">
          {!activeMovie ? (
            <div className="home-hero-empty">
              <span className="planned-pill">К просмотру</span>
              <h1>Список к просмотру пока пуст</h1>
              <p>Предложите фильм, чтобы выбрать, что посмотреть следующим на встрече клуба.</p>
              <button
                className="button button-primary"
                type="button"
                onClick={() => {
                  if (!currentUser) setAuthOpen(true);
                  else setCommandSearchOpen(true);
                }}
              >
                <span className="button-content">
                  <Plus size={16} aria-hidden="true" />
                  <span>Предложить фильм</span>
                </span>
              </button>
            </div>
          ) : (
            <div
              className="home-slider"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") goPrev();
                if (e.key === "ArrowRight") goNext();
              }}
            >
              {activeExtras?.backdrop ? (
                <div
                  key={activeMovie.id}
                  className="home-slider-backdrop"
                  style={{ backgroundImage: `url("${activeExtras.backdrop.replace(/"/g, '\\"')}")` }}
                  aria-hidden="true"
                />
              ) : null}
              <div className="home-slider-ambient" aria-hidden="true" />
              <div className="home-slider-scrim" aria-hidden="true" />

              <div className="home-slider-top-badge">
                <span className="home-slider-tag">К просмотру</span>
                {plannedMovies.length > 1 ? (
                  <span className="home-slider-counter">
                    {safeIndex + 1} из {plannedMovies.length}
                  </span>
                ) : null}
              </div>

              {plannedMovies.length > 1 ? (
                <>
                  <button
                    className="home-slider-arrow home-slider-arrow-prev"
                    type="button"
                    aria-label="Предыдущий фильм"
                    onClick={goPrev}
                  >
                    <ChevronLeft size={22} />
                  </button>
                  <button
                    className="home-slider-arrow home-slider-arrow-next"
                    type="button"
                    aria-label="Следующий фильм"
                    onClick={goNext}
                  >
                    <ChevronRight size={22} />
                  </button>
                </>
              ) : null}

              <div className="home-slider-inner">
                <button
                  type="button"
                  className={`poster-slot home-slider-poster${!activePosterUrl || posterFailed ? " poster-placeholder" : ""}`}
                  onClick={() => openMoviePage(activeMovie.id)}
                >
                  {activePosterUrl && !posterFailed ? (
                    <img
                      src={activePosterUrl}
                      alt={`Постер: ${activeMovie.title}`}
                      onError={() => setPosterFailed(true)}
                    />
                  ) : (
                    <Film size={40} aria-hidden="true" />
                  )}
                </button>

                <div className="home-slider-copy">
                  <h1 className="home-slider-title" onClick={() => openMoviePage(activeMovie.id)}>
                    {activeMovie.title}
                  </h1>

                  <div className="home-slider-meta">
                    {[activeMovie.genre, activeMovie.year, runtimeLabel].filter(Boolean).join(" • ") || "Фильм"}
                  </div>

                  {activeMovie.notes ? (
                    <p className="home-slider-synopsis">{activeMovie.notes}</p>
                  ) : null}

                  {proposerLabel ? (
                    <div className="home-slider-proposer">
                      <span>Предложил:</span>
                      {currentUser ? (
                        <UserHoverCard
                          userId={activeMovie.createdBy}
                          user={proposerUser || { displayName: proposerLabel }}
                          fallbackLabel={proposerLabel}
                        >
                          <span className="home-slider-proposer-chip">
                            <UserAvatar user={proposerUser || { displayName: proposerLabel }} size="xs" />
                            <strong>{proposerLabel}</strong>
                          </span>
                        </UserHoverCard>
                      ) : (
                        <span className="home-slider-proposer-chip">
                          <UserAvatar user={{ displayName: "Участник клуба" }} size="xs" />
                          <strong>Участник клуба</strong>
                        </span>
                      )}
                    </div>
                  ) : null}

                  <div className="home-slider-actions">
                    <button
                      className="movie-action-pill movie-action-pill-primary"
                      type="button"
                      onClick={() => openMoviePage(activeMovie.id)}
                    >
                      <span>Подробнее</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                    {activeExtras?.trailer ? (
                      <button
                        className="movie-action-pill"
                        type="button"
                        onClick={() => setTrailerOpen(true)}
                      >
                        <Play size={14} fill="currentColor" aria-hidden="true" />
                        <span>Трейлер</span>
                      </button>
                    ) : null}
                    {isAdmin ? (
                      <button
                        className="movie-action-pill"
                        type="button"
                        onClick={() => void markMovieWatched(activeMovie.id)}
                      >
                        <Check size={15} aria-hidden="true" />
                        <span>Отметить просмотренным</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              {plannedMovies.length > 1 ? (
                <div className="home-slider-dots" role="tablist" aria-label="Выбор фильма к просмотру">
                  {plannedMovies.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === safeIndex}
                      aria-label={item.title}
                      title={item.title}
                      className={`home-slider-dot${idx === safeIndex ? " is-active" : ""}`}
                      onClick={() => setSlideIndex(idx)}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </section>

        <section className="home-recent-section" aria-label="Последние просмотренные фильмы">
          <div className="home-section-head">
            <div className="home-section-title-group">
              <h2 className="movie-section-title">Последние просмотренные</h2>
            </div>
            <div className="home-section-controls">
              {recentWatched.length > 0 ? (
                <div className="home-strip-arrows">
                  <button
                    className="home-strip-arrow"
                    type="button"
                    aria-label="Прокрутить влево"
                    onClick={() => scrollRecent(-1)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    className="home-strip-arrow"
                    type="button"
                    aria-label="Прокрутить вправо"
                    onClick={() => scrollRecent(1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              ) : null}
              <button
                className="movie-action-pill home-all-link"
                type="button"
                onClick={() => setActiveTab("watched")}
              >
                <span>Все фильмы</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          {!recentWatched.length ? (
            <p className="panel-hint">Просмотренных фильмов пока нет.</p>
          ) : (
            <div ref={recentStripRef} className="home-recent-strip">
              {recentWatched.map((movie) => (
                <RecentMovieTile
                  key={movie.id}
                  movie={movie}
                  tmdbSettings={tmdbSettings}
                  onOpen={openMoviePage}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <ModalDialog open={Boolean(trailerOpen && activeExtras?.trailer)} onClose={() => setTrailerOpen(false)}>
        <div className="dialog-card modal-shell trailer-modal-shell">
          <ModalHeader
            title="Трейлер"
            subtitle={activeMovie?.title || ""}
            onClose={() => setTrailerOpen(false)}
          />
          <div className="trailer-modal-body">
            {trailerOpen && activeExtras?.trailer ? (
              <>
                <div className="trailer-modal-frame">
                  <iframe
                    src={`https://www.youtube.com/embed/${encodeURIComponent(activeExtras.trailer.key)}?autoplay=1&rel=0`}
                    title={activeExtras.trailer.name}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                <div className="trailer-modal-footer">
                  <a
                    className="movie-action-pill"
                    href={`https://www.youtube.com/watch?v=${encodeURIComponent(activeExtras.trailer.key)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Открыть на YouTube</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </ModalDialog>
    </main>
  );
}
