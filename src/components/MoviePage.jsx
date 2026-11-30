import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ExternalLink, Film, Pencil, Play, Star, Trash2, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchTmdbMoviePageExtras, fetchTmdbPersonDetails, resolveTmdbPosterUrl, searchTmdbMovies } from "../lib/tmdb";
import { formatDate, formatRuntime, getAverageRating, getUserLabel } from "../lib/utils";
import { UserAvatar } from "./UserAvatar";
import { ModalDialog, ModalHeader } from "./ModalDialog";

function CastCard({ person, tmdbSettings, onProxyUsed }) {
  const [hovered, setHovered] = useState(false);
  const [popupPos, setPopupPos] = useState("above"); // "above" | "below"
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const cardRef = useRef(null);
  const hoverTimerRef = useRef(null);

  const numericId = Number(person.id);
  const canFetchDetails = Number.isFinite(numericId) && numericId > 0 && Boolean(tmdbSettings?.tmdbToken);

  useEffect(() => {
    setDetails(null);
    setLoading(false);
  }, [person.id]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  function handleMouseEnter() {
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      setPopupPos(rect.top < 320 ? "below" : "above");
    }
    setHovered(true);

    if (canFetchDetails && !details && !loading) {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = setTimeout(async () => {
        setLoading(true);
        try {
          const data = await fetchTmdbPersonDetails(numericId, tmdbSettings, onProxyUsed);
          if (data) setDetails(data);
        } catch {
          // Ignore non-critical person fetch errors
        } finally {
          setLoading(false);
        }
      }, 140);
    }
  }

  function handleMouseLeave() {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHovered(false);
  }

  const birthLabel = details?.birthday
    ? details.deathday
      ? `${formatDate(details.birthday)} — ${formatDate(details.deathday)}`
      : formatDate(details.birthday)
    : "";

  return (
    <div
      ref={cardRef}
      className={`movie-cast-card${hovered ? " cast-card-hovered" : ""}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="movie-cast-photo">
        {person.profile ? (
          <img src={person.profile} alt={person.name} loading="lazy" />
        ) : (
          <span>{person.name.slice(0, 1).toUpperCase()}</span>
        )}
      </div>
      <div className="movie-cast-meta">
        <strong>{person.name}</strong>
        {person.role ? <span>{person.role}</span> : null}
      </div>

      {hovered && (
        <div className={`cast-popup cast-popup-${popupPos}`}>
          <div className="cast-popup-header">
            <div className="cast-popup-photo">
              {person.profile ? (
                <img src={person.profile} alt={person.name} />
              ) : (
                <span>{person.name.slice(0, 1).toUpperCase()}</span>
              )}
            </div>
            <div className="cast-popup-info">
              <strong className="cast-popup-name">{person.name}</strong>
              {person.role ? <span className="cast-popup-role">{person.role}</span> : null}
              {birthLabel ? <span className="cast-popup-birth">{birthLabel}</span> : null}
            </div>
          </div>

          {loading ? (
            <div className="cast-popup-divider">
              <span className="cast-popup-loading">Загрузка...</span>
            </div>
          ) : details?.biography ? (
            <div className="cast-popup-divider">
              <p className="cast-popup-bio">{details.biography}</p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function MoviePage() {
  const {
    currentUser,
    isAdmin,
    users,
    movies,
    tmdbSettings,
    setTmdbSettings,
    selectedMovieId,
    closeMoviePage,
    setRatingMovieId,
    setEditMovieId,
    setAuthOpen,
    deleteMovie,
    deleteRating,
    markMovieWatched
  } = useApp();

  const movie = movies.find((m) => m.id === selectedMovieId) || null;
  const [posterFailed, setPosterFailed] = useState(false);
  const [extras, setExtras] = useState(null);
  const [trailerOpen, setTrailerOpen] = useState(false);

  useEffect(() => {
    setPosterFailed(false);
    setExtras(null);
    setTrailerOpen(false);

    if (!movie || !tmdbSettings?.tmdbToken) return undefined;

    let cancelled = false;
    const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));

    (async () => {
      try {
        let targetTmdbId = movie.tmdbId;
        if (!targetTmdbId && movie.title) {
          const results = await searchTmdbMovies(movie.title, tmdbSettings, onProxy);
          if (cancelled || !results.length) return;
          const exactYear = movie.year ? results.find((r) => r.year === String(movie.year)) : null;
          targetTmdbId = String((exactYear || results[0]).id || "");
        }
        if (!targetTmdbId || cancelled) return;
        const data = await fetchTmdbMoviePageExtras(targetTmdbId, tmdbSettings, onProxy);
        if (!cancelled && data) setExtras(data);
      } catch {
        // Ignore non-critical TMDB extras errors
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [movie?.id, movie?.tmdbId, movie?.title, movie?.year, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, setTmdbSettings]);

  if (!movie) {
    return (
      <main className="board movie-board">
        <div className="movie-page-wrap">
          <button className="movie-back-pill" type="button" onClick={closeMoviePage}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Назад к списку</span>
          </button>
          <div className="empty-state movie-not-found">
            <h3>Фильм не найден</h3>
            <p>Возможно, он был удалён или ссылка устарела.</p>
            <button className="button button-primary" type="button" onClick={closeMoviePage}>
              Вернуться к коллекции
            </button>
          </div>
        </div>
      </main>
    );
  }

  const planned = movie.status === "planned";
  const proposerUser = movie.createdBy ? users.find((u) => u.id === movie.createdBy) : null;
  const proposerLabel = proposerUser ? getUserLabel(proposerUser) : movie.createdByLabel;
  const canDeletePlannedOwn = Boolean(planned && currentUser && movie.createdBy === currentUser.uid);

  const posterUrl = movie.poster ? resolveTmdbPosterUrl(movie.poster, tmdbSettings) : "";
  const average = getAverageRating(movie);
  const currentUserRating = currentUser ? movie.userRatings?.[currentUser.uid]?.value : null;
  const ratingEntries = Object.entries(movie.userRatings || {}).sort(
    ([, a], [, b]) => Number(b?.value || 0) - Number(a?.value || 0)
  );
  const runtimeLabel = formatRuntime(movie.runtime);
  const metaParts = [
    planned ? "По плану" : "Фильм",
    movie.genre || null,
    movie.year || null,
    runtimeLabel || null
  ].filter(Boolean);

  const directorCards = extras?.directors?.length
    ? extras.directors.map((d) => ({ ...d, role: "Режиссёр" }))
    : (movie.director
        ? movie.director
            .split(",")
            .map((name) => name.trim())
            .filter(Boolean)
            .map((name) => ({ id: `dir-${name}`, name, profile: "", role: "Режиссёр" }))
        : []);

  const castCards = (extras?.cast || []).map((actor) => ({
    id: actor.id || actor.name,
    name: actor.name,
    profile: actor.profile,
    role: actor.character || ""
  }));

  return (
    <main className="board movie-board">
      <article className="movie-page">
        <div className="movie-hero-bleed">
          {extras?.backdrop ? (
            <div
              className="movie-hero-backdrop"
              style={{ backgroundImage: `url("${extras.backdrop.replace(/"/g, '\\"')}")` }}
              aria-hidden="true"
            />
          ) : null}
          <div className="movie-hero-ambient" aria-hidden="true" />
          <div className="movie-hero-scrim" aria-hidden="true" />

          <div className="movie-page-wrap movie-hero-content">
            <div className="movie-hero-grid">
              <div className={`poster-slot movie-hero-poster${!posterUrl || posterFailed ? " poster-placeholder" : ""}`}>
                {posterUrl && !posterFailed ? (
                  <img
                    src={posterUrl}
                    alt={`Постер: ${movie.title}`}
                    onError={() => setPosterFailed(true)}
                  />
                ) : (
                  <Film size={44} aria-hidden="true" />
                )}
              </div>

              <div className="movie-hero-info">
                <h1 className="movie-hero-title">{movie.title}</h1>

                <div className="movie-hero-meta-row">
                  <span className="movie-hero-meta-text">{metaParts.join(" • ")}</span>
                </div>

                {movie.notes ? <p className="movie-hero-synopsis">{movie.notes}</p> : null}

                <div className="movie-hero-actions">
                  {planned && isAdmin ? (
                    <button
                      className="movie-action-pill movie-action-pill-primary"
                      type="button"
                      onClick={() => void markMovieWatched(movie.id)}
                    >
                      <Check size={15} aria-hidden="true" />
                      <span>Отметить просмотренным</span>
                    </button>
                  ) : null}
                  {extras?.trailer ? (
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
                      onClick={() => setEditMovieId(movie.id)}
                    >
                      <Pencil size={14} aria-hidden="true" />
                      <span>Редактировать</span>
                    </button>
                  ) : null}
                  {movie.tmdbId ? (
                    <a
                      className="movie-action-pill"
                      href={`https://www.themoviedb.org/movie/${encodeURIComponent(movie.tmdbId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>TMDB</span>
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  ) : null}
                  {isAdmin || canDeletePlannedOwn ? (
                    <button
                      className="movie-action-pill"
                      type="button"
                      onClick={() => void deleteMovie(movie.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Удалить</span>
                    </button>
                  ) : null}
                </div>

                <div className="movie-hero-credits">
                  {!planned && movie.watchedOn ? (
                    <span>
                      Просмотрено: <strong>{formatDate(movie.watchedOn)}</strong>
                    </span>
                  ) : null}
                  {proposerLabel ? (
                    <span>
                      Предложил: <strong>{proposerLabel}</strong>
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="movie-hero-side">
                {planned ? (
                  <div className="planned-pill">По плану</div>
                ) : (
                  <>
                    <div className="movie-hero-avg-card">
                      <div className="score-pill movie-hero-avg-pill">{average.toFixed(1)}</div>
                      <span className="movie-hero-avg-label">Средняя оценка</span>
                      <span className="movie-hero-avg-count">Оценок: {ratingEntries.length}</span>
                      <button
                        className="movie-action-pill movie-action-pill-primary movie-hero-rate-btn"
                        type="button"
                        onClick={() => {
                          if (!currentUser) setAuthOpen(true);
                          else setRatingMovieId(movie.id);
                        }}
                      >
                        <Star size={15} fill="currentColor" aria-hidden="true" />
                        <span>
                          {currentUserRating
                            ? `Изменить (${Number(currentUserRating).toFixed(1)})`
                            : "Оценить"}
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="movie-page-wrap movie-page-sections">
          {directorCards.length ? (
            <section className="movie-clean-section">
              <div className="movie-section-head">
                <h2 className="movie-section-title">{directorCards.length > 1 ? "Режиссёры" : "Режиссёр"}</h2>
                {directorCards.length > 1 ? (
                  <span className="movie-section-count">{directorCards.length}</span>
                ) : null}
              </div>
              <div className="movie-cast-grid">
                {directorCards.map((director) => (
                  <CastCard
                    key={director.id}
                    person={director}
                    tmdbSettings={tmdbSettings}
                    onProxyUsed={(usedProxy) =>
                      setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }))
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {castCards.length ? (
            <section className="movie-clean-section">
              <div className="movie-section-head">
                <h2 className="movie-section-title">В ролях</h2>
                <span className="movie-section-count">{castCards.length}</span>
              </div>
              <div className="movie-cast-grid">
                {castCards.map((actor) => (
                  <CastCard
                    key={actor.id}
                    person={actor}
                    tmdbSettings={tmdbSettings}
                    onProxyUsed={(usedProxy) =>
                      setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }))
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {!planned ? (
            <section className="movie-clean-section">
              <div className="movie-section-head">
                <h2 className="movie-section-title">Оценки участников</h2>
                <span className="movie-section-count">Всего: {ratingEntries.length}</span>
              </div>
              {!ratingEntries.length ? (
                <p className="panel-hint">Оценок пока нет.</p>
              ) : (
                <div className="movie-ratings-row">
                  {ratingEntries.map(([userId, item]) => {
                    const matchedUser = users.find((u) => u.id === userId) || null;
                    const label = matchedUser ? getUserLabel(matchedUser) : (item.userLabel || item.userEmail || userId);
                    const avatarUser = matchedUser || { displayName: label, email: item.userEmail || label };
                    return (
                      <div key={userId} className="movie-rating-chip">
                        <span className="movie-rating-chip-user">
                          <UserAvatar user={avatarUser} size="xs" />
                          <strong>{label}</strong>
                        </span>
                        <span className="movie-rating-chip-right">
                          <span className="movie-rating-chip-score">
                            <Star size={11} fill="currentColor" aria-hidden="true" />
                            <span>{Number(item.value || 0).toFixed(1)}</span>
                          </span>
                          {isAdmin ? (
                            <button
                              className="movie-rating-chip-delete"
                              type="button"
                              title="Удалить оценку"
                              aria-label={`Удалить оценку пользователя ${label}`}
                              onClick={() => void deleteRating(movie.id, userId)}
                            >
                              <X size={13} />
                            </button>
                          ) : null}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : null}
        </div>
      </article>

      <ModalDialog open={Boolean(trailerOpen && extras?.trailer)} onClose={() => setTrailerOpen(false)}>
        <div className="dialog-card modal-shell trailer-modal-shell">
          <ModalHeader
            title="Трейлер"
            subtitle={movie.title}
            onClose={() => setTrailerOpen(false)}
          />
          <div className="trailer-modal-body">
            {trailerOpen && extras?.trailer ? (
              <div className="trailer-modal-frame">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(extras.trailer.key)}?autoplay=1&rel=0`}
                  title={extras.trailer.name}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : null}
          </div>
        </div>
      </ModalDialog>
    </main>
  );
}
