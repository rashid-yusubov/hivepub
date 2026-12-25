import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Play, Plus, Star } from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchTmdbMoviePageExtras, searchTmdbMovies } from "../lib/tmdb";
import { formatDate, formatRuntime, getAverageRating, getCreatedAtMs, getMaskedUserInfo, getRatingToneClass } from "../lib/utils";
import { PosterSlot } from "./PosterSlot";
import { TrailerDialog } from "./TrailerDialog";
import { UserAvatar } from "./UserAvatar";
import { UserHoverCard } from "./UserHoverCard";

function RecentMovieTile({ movie, tmdbSettings, onOpen }) {
  const avg = getAverageRating(movie);
  const label = `${movie.title}${movie.year ? ` (${movie.year})` : ""}${avg > 0 ? `, рейтинг ${avg.toFixed(1)}` : ""}`;

  return (
    <button className="home-recent-card" type="button" aria-label={label} onClick={() => onOpen(movie.id)}>
      <PosterSlot
        poster={movie.poster}
        tmdbSettings={tmdbSettings}
        alt={`Постер: ${movie.title}`}
        className="home-recent-poster"
        iconSize={28}
      >
        {avg > 0 ? (
          <span className={`profile-movie-badge ${getRatingToneClass(avg)}`}>
            <Star size={11} fill="currentColor" aria-hidden="true" />
            <span>{avg.toFixed(1)}</span>
          </span>
        ) : null}
      </PosterSlot>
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
    () => movies
      .filter((m) => m.status === "planned")
      .slice()
      .sort((a, b) => {
        const diff = getCreatedAtMs(a) - getCreatedAtMs(b);
        if (diff !== 0) return diff;
        return String(a.title || "").localeCompare(String(b.title || ""), "ru");
      }),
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
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [mobileTrailerMovie, setMobileTrailerMovie] = useState(null);
  const recentStripRef = useRef(null);
  const mobileCarouselRef = useRef(null);
  const touchStartRef = useRef({ x: 0, y: 0 });
  const [mobileActiveIdx, setMobileActiveIdx] = useState(0);

  const safeIndex = plannedMovies.length ? ((slideIndex % plannedMovies.length) + plannedMovies.length) % plannedMovies.length : 0;
  const activeMovie = plannedMovies[safeIndex] || null;

  useEffect(() => {
    setTrailerOpen(false);
  }, [activeMovie?.id]);

  useEffect(() => {
    if (!tmdbSettings?.tmdbToken || !plannedMovies.length) return undefined;

    let cancelled = false;
    const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));
    const targets = [activeMovie, ...plannedMovies.slice(0, 4)].filter(
      (item, idx, arr) => item && arr.findIndex((x) => x?.id === item.id) === idx && !extrasByMovieId[item.id]
    );
    if (!targets.length) return undefined;

    (async () => {
      for (const item of targets) {
        if (cancelled) break;
        try {
          let targetTmdbId = item.tmdbId;
          if (!targetTmdbId && item.title) {
            const results = await searchTmdbMovies(item.title, tmdbSettings, onProxy);
            if (cancelled || !results.length) continue;
            const exactYear = item.year ? results.find((r) => r.year === String(item.year)) : null;
            targetTmdbId = String((exactYear || results[0]).id || "");
          }
          if (!targetTmdbId || cancelled) continue;
          const data = await fetchTmdbMoviePageExtras(targetTmdbId, tmdbSettings, onProxy);
          if (!cancelled && data) {
            setExtrasByMovieId((prev) => ({ ...prev, [item.id]: data }));
          }
        } catch {
          // Ignore non-critical TMDB extras errors
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeMovie?.id, plannedMovies, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, extrasByMovieId, setTmdbSettings]);

  const goPrev = () => {
    if (plannedMovies.length <= 1) return;
    setSlideIndex((prev) => (prev - 1 + plannedMovies.length) % plannedMovies.length);
  };

  const goNext = () => {
    if (plannedMovies.length <= 1) return;
    setSlideIndex((prev) => (prev + 1) % plannedMovies.length);
  };

  const handleSliderKeyDown = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goNext();
    }
  };

  const handleTouchStart = (e) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
    if (plannedMovies.length <= 1) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const scrollRecent = (direction) => {
    if (!recentStripRef.current) return;
    const amount = Math.max(320, recentStripRef.current.clientWidth * 0.75);
    recentStripRef.current.scrollBy({
      left: direction * amount,
      behavior: "smooth"
    });
  };

  const handleMobileScroll = () => {
    const el = mobileCarouselRef.current;
    if (!el || !el.clientWidth) return;
    const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
    if (nextIdx !== mobileActiveIdx) {
      setMobileActiveIdx(Math.max(0, Math.min(plannedMovies.length - 1, nextIdx)));
    }
  };

  const scrollMobileTo = (idx) => {
    const el = mobileCarouselRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: "smooth" });
    setMobileActiveIdx(idx);
  };

  const activeExtras = activeMovie ? extrasByMovieId[activeMovie.id] || null : null;
  const proposerUser = activeMovie?.createdBy ? users.find((u) => u.id === activeMovie.createdBy) : null;
  const proposerInfo = activeMovie
    ? getMaskedUserInfo(Boolean(currentUser), proposerUser, activeMovie.createdByLabel)
    : { label: "", avatarUser: null };
  const proposerLabel = currentUser ? proposerInfo.label : (activeMovie?.createdBy || activeMovie?.createdByLabel ? proposerInfo.label : "");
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
            <>
            <div className="home-mobile-carousel-wrap">
              <div className="home-mobile-top-tag">
                <span>К просмотру</span>
                {plannedMovies.length > 1 ? (
                  <span className="home-slider-counter">
                    {mobileActiveIdx + 1} / {plannedMovies.length}
                  </span>
                ) : null}
              </div>

              <div
                ref={mobileCarouselRef}
                className="home-mobile-carousel"
                role="region"
                aria-roledescription="carousel"
                aria-label="Фильмы к просмотру"
                onScroll={handleMobileScroll}
              >
                {plannedMovies.map((item, idx) => {
                  const itemExtras = extrasByMovieId[item.id] || null;
                  const itemBg = itemExtras?.backdrop || item.poster || "";
                  const itemGenre = (item.genre || "")
                    .split(",")
                    .map((g) => g.trim())
                    .filter(Boolean)
                    .slice(0, 2)
                    .join(", ");
                  const itemMeta = [item.year, itemGenre, formatRuntime(item.runtime)].filter(Boolean).join(" • ");

                  return (
                    <article key={item.id} className="home-mobile-slide">
                      {itemBg ? (
                        <div
                          className="home-mobile-slide-bg"
                          style={{ backgroundImage: `url("${itemBg.replace(/"/g, '\\"')}")` }}
                          aria-hidden="true"
                        />
                      ) : null}
                      <div className="home-mobile-slide-scrim" aria-hidden="true" />
                      <div className="home-mobile-slide-content">
                        <PosterSlot
                          poster={item.poster}
                          tmdbSettings={tmdbSettings}
                          alt={`Постер: ${item.title}`}
                          className="home-mobile-slide-poster"
                          iconSize={32}
                          loading="eager"
                          onClick={() => openMoviePage(item.id)}
                        />
                        <h1 className="home-mobile-slide-title">
                          <button
                            type="button"
                            className="home-mobile-slide-trigger"
                            onClick={() => openMoviePage(item.id)}
                          >
                            {item.title}
                          </button>
                        </h1>
                        {itemMeta ? <p className="home-mobile-slide-meta">{itemMeta}</p> : null}
                        <div className="home-mobile-slide-actions">
                          <button
                            type="button"
                            className="home-mobile-slide-cta"
                            onClick={() => openMoviePage(item.id)}
                          >
                            <span>Подробнее</span>
                            <ArrowRight size={15} aria-hidden="true" />
                          </button>
                          {itemExtras?.trailer ? (
                            <button
                              type="button"
                              className="home-mobile-slide-trailer-pill"
                              onClick={() => {
                                setMobileTrailerMovie({ title: item.title, trailer: itemExtras.trailer });
                              }}
                            >
                              <Play size={14} fill="currentColor" aria-hidden="true" />
                              <span>Трейлер</span>
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {plannedMovies.length > 1 ? (
                <div className="home-mobile-dots" role="tablist" aria-label="Выбор фильма к просмотру">
                  {plannedMovies.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === mobileActiveIdx}
                      aria-label={item.title}
                      className={`home-slider-dot${idx === mobileActiveIdx ? " is-active" : ""}`}
                      onClick={() => scrollMobileTo(idx)}
                    />
                  ))}
                </div>
              ) : null}
            </div>

            <div
              className="home-slider"
              tabIndex={0}
              role="region"
              aria-roledescription="carousel"
              aria-label="Рекомендуемые фильмы"
              onKeyDown={handleSliderKeyDown}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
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
                    {safeIndex + 1} / {plannedMovies.length}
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
                <PosterSlot
                  poster={activeMovie.poster}
                  tmdbSettings={tmdbSettings}
                  alt={`Постер: ${activeMovie.title}`}
                  className="home-slider-poster"
                  iconSize={40}
                  loading="eager"
                  onClick={() => openMoviePage(activeMovie.id)}
                />

                <div className="home-slider-copy">
                  <h1 className="home-slider-title">
                    <button
                      type="button"
                      className="home-slider-title-btn"
                      onClick={() => openMoviePage(activeMovie.id)}
                    >
                      {activeMovie.title}
                    </button>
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
                        className="movie-action-pill home-action-watched"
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
            </>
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

      <TrailerDialog
        open={trailerOpen || Boolean(mobileTrailerMovie)}
        trailer={mobileTrailerMovie ? mobileTrailerMovie.trailer : activeExtras?.trailer}
        title={mobileTrailerMovie ? mobileTrailerMovie.title : (activeMovie?.title || "")}
        onClose={() => {
          setTrailerOpen(false);
          setMobileTrailerMovie(null);
        }}
      />
    </main>
  );
}
