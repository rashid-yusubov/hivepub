import { useEffect, useState } from "react";
import { ArrowRight, ExternalLink, Film, Play, Star, User, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchTmdbMoviePreview, resolveTmdbPosterUrl } from "../lib/tmdb";
import { formatRuntime, getAverageRating, getRatingToneClass } from "../lib/utils";
import { ListStatusMenu } from "./ListStatusMenu";
import { ModalDialog } from "./ModalDialog";
import { PosterSlot } from "./PosterSlot";
import { TrailerDialog } from "./TrailerDialog";

export function TmdbMoviePreviewDialog({
  movie,
  clubMovie,
  onClose,
  onOpenClub,
  onOpenPerson,
  onProposeSuccess
}) {
  const {
    tmdbSettings,
    setTmdbSettings,
    openTmdbMoviePage
  } = useApp();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  const open = Boolean(movie?.id);

  useEffect(() => {
    setDetails(null);
    setTrailerOpen(false);
    if (!open || !movie?.id || !tmdbSettings?.tmdbToken) return undefined;

    let cancelled = false;
    setLoading(true);
    const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));

    fetchTmdbMoviePreview(movie.id, tmdbSettings, onProxy)
      .then((data) => {
        if (!cancelled && data) setDetails(data);
      })
      .catch(() => {
        // Keep basic card info as fallback
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, movie?.id, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, setTmdbSettings]);

  if (!open) return null;

  const title = details?.title || movie.title;
  const originalTitle = details?.originalTitle || movie.originalTitle || "";
  const year = details?.year || movie.year || "";
  const poster = details?.poster || movie.poster || "";
  const backdrop = details?.backdrop || "";
  const overview = details?.notes || movie.overview || "";
  const runtimeLabel = formatRuntime(details?.runtime);
  const genreText = details?.genre || "";
  const clubAvg = clubMovie && clubMovie.status !== "planned" ? getAverageRating(clubMovie) : 0;
  const displayRating = clubAvg > 0 ? clubAvg : (details?.rating || movie.rating || 0);
  const ratingLabel = clubAvg > 0 ? "Клуб" : "";
  const trailer = details?.trailer || null;

  return (
    <>
      <ModalDialog open={open && !trailerOpen} onClose={onClose} className="tmdb-preview-dialog">
        <div className="dialog-card tmdb-preview-card">
          <div className="tmdb-preview-hero">
            {backdrop ? (
              <div
                className="tmdb-preview-backdrop"
                style={{ backgroundImage: `url("${backdrop.replace(/"/g, '\\"')}")` }}
                aria-hidden="true"
              />
            ) : null}
            <div className="tmdb-preview-scrim" aria-hidden="true" />
            <button
              type="button"
              className="tmdb-preview-close"
              aria-label="Закрыть"
              onClick={onClose}
            >
              <X size={18} />
            </button>

            <div className="tmdb-preview-hero-inner">
              <PosterSlot
                poster={poster}
                tmdbSettings={tmdbSettings}
                alt={`Постер: ${title}`}
                className="tmdb-preview-poster"
                iconSize={34}
                loading="eager"
              />

              <div className="tmdb-preview-copy">
                <h2 className="tmdb-preview-title">{title}</h2>
                {originalTitle ? (
                  <p className="tmdb-preview-original">{originalTitle}</p>
                ) : null}

                <div className="tmdb-preview-meta">
                  {displayRating > 0 ? (
                    <span className={`tmdb-preview-score ${getRatingToneClass(displayRating)}`}>
                      <Star size={12} fill="currentColor" aria-hidden="true" />
                      <strong>{displayRating.toFixed(1)}</strong>
                      {ratingLabel ? <span className="tmdb-preview-score-src">{ratingLabel}</span> : null}
                    </span>
                  ) : null}
                  {year ? <span>{year}</span> : null}
                  {runtimeLabel ? <span>{runtimeLabel}</span> : null}
                  {genreText ? <span>{genreText}</span> : null}
                </div>

                {details?.tagline ? (
                  <p className="tmdb-preview-tagline">«{details.tagline}»</p>
                ) : null}

                <div className="tmdb-preview-actions">
                  <ListStatusMenu
                    tmdbMovie={details || movie}
                    clubMovie={clubMovie}
                    variant="pill"
                    onStatusSuccess={(status, movieTitle) => {
                      if (status !== "none") onProposeSuccess?.(movieTitle);
                    }}
                  />

                  <button
                    type="button"
                    className="movie-action-pill"
                    onClick={() => {
                      onClose?.();
                      if (clubMovie) {
                        onOpenClub?.(clubMovie.id);
                      } else {
                        openTmdbMoviePage(movie.id);
                      }
                    }}
                  >
                    <span>Страница фильма</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>

                  {trailer ? (
                    <button
                      type="button"
                      className="movie-action-pill"
                      onClick={() => setTrailerOpen(true)}
                    >
                      <Play size={14} fill="currentColor" aria-hidden="true" />
                      <span>Трейлер</span>
                    </button>
                  ) : null}

                  <a
                    className="movie-action-pill tmdb-preview-ext"
                    href={`https://www.themoviedb.org/movie/${encodeURIComponent(movie.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Открыть на TMDB"
                    aria-label="Открыть на TMDB"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    <span>TMDB</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="tmdb-preview-body">
            {overview ? (
              <p className="tmdb-preview-overview">{overview}</p>
            ) : loading ? (
              <p className="tmdb-preview-muted">Загрузка описания...</p>
            ) : (
              <p className="tmdb-preview-muted">Описание пока не добавлено.</p>
            )}

            {details?.directors?.length ? (
              <div className="tmdb-preview-crew">
                <span className="tmdb-preview-crew-label">Режиссёр:</span>
                <div className="tmdb-preview-crew-list">
                  {details.directors.map((dir) => (
                    <button
                      key={dir.id}
                      type="button"
                      className="tmdb-preview-person-chip"
                      onClick={() => {
                        onClose?.();
                        onOpenPerson?.(dir.id);
                      }}
                    >
                      <span>{dir.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {details?.cast?.length ? (
              <div className="tmdb-preview-cast-section">
                <h3 className="tmdb-preview-section-label">В ролях</h3>
                <div className="tmdb-preview-cast-strip">
                  {details.cast.map((person) => {
                    const photoUrl = person.profile ? resolveTmdbPosterUrl(person.profile, tmdbSettings) : "";
                    return (
                      <button
                        key={person.id}
                        type="button"
                        className="tmdb-preview-cast-item"
                        onClick={() => {
                          onClose?.();
                          onOpenPerson?.(person.id);
                        }}
                      >
                        <div className="tmdb-preview-cast-photo">
                          {photoUrl ? (
                            <img src={photoUrl} alt={person.name} loading="lazy" />
                          ) : (
                            <User size={18} aria-hidden="true" />
                          )}
                        </div>
                        <strong title={person.name}>{person.name}</strong>
                        {person.character ? <span title={person.character}>{person.character}</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {!loading && !details?.cast?.length && !overview ? (
              <div className="tmdb-preview-empty-icon" aria-hidden="true">
                <Film size={20} />
              </div>
            ) : null}
          </div>
        </div>
      </ModalDialog>

      <TrailerDialog
        open={trailerOpen}
        trailer={trailer}
        title={title}
        onClose={() => setTrailerOpen(false)}
      />
    </>
  );
}
