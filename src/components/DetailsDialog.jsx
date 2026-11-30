import { useState } from "react";
import { useApp } from "../context/AppContext";
import { resolveTmdbPosterUrl } from "../lib/tmdb";
import { formatDate, formatRuntime, getAverageRating, getUserLabel } from "../lib/utils";
import { ModalDialog, ModalHeader } from "./ModalDialog";
import { UserAvatar } from "./UserAvatar";

export function DetailsDialog() {
  const {
    currentUser,
    isAdmin,
    users,
    movies,
    tmdbSettings,
    detailsMovieId,
    setDetailsMovieId,
    setRatingMovieId,
    setEditMovieId,
    setAuthOpen,
    deleteMovie,
    deleteRating,
    markMovieWatched
  } = useApp();

  const [posterFailed, setPosterFailed] = useState(false);

  const movie = movies.find((m) => m.id === detailsMovieId) || null;
  if (!movie) {
    return <ModalDialog open={false} onClose={() => setDetailsMovieId(null)} />;
  }

  const planned = movie.status === "planned";
  const proposerUser = movie.createdBy ? users.find((u) => u.id === movie.createdBy) : null;
  const proposerLabel = proposerUser ? getUserLabel(proposerUser) : movie.createdByLabel;
  const proposerAvatarUser = proposerUser || (proposerLabel ? { displayName: proposerLabel, email: proposerLabel } : null);
  const canDeletePlannedOwn = Boolean(planned && currentUser && movie.createdBy === currentUser.uid);

  const metaParts = [];
  if (movie.genre) metaParts.push(movie.genre);
  const runtimeLabel = formatRuntime(movie.runtime);
  if (runtimeLabel) metaParts.push(runtimeLabel);
  if (!planned && movie.watchedOn) metaParts.push(formatDate(movie.watchedOn));

  const posterUrl = movie.poster ? resolveTmdbPosterUrl(movie.poster, tmdbSettings) : "";
  const currentUserRating = currentUser ? movie.userRatings?.[currentUser.uid]?.value : null;
  const ratingEntries = Object.entries(movie.userRatings || {});

  return (
    <ModalDialog open={Boolean(movie)} onClose={() => setDetailsMovieId(null)}>
      <div className="dialog-card modal-shell details-card">
        <ModalHeader
          title={movie.title}
          subtitle={planned ? "Фильм по плану" : (movie.year ? `Год выхода: ${movie.year}` : "О фильме")}
          onClose={() => setDetailsMovieId(null)}
        />
        <div className="modal-body">
          <div className="details-layout">
          <div className="poster-slot details-poster">
            {posterUrl && !posterFailed ? (
              <img src={posterUrl} alt={`Постер: ${movie.title}`} onError={() => setPosterFailed(true)} />
            ) : (
              movie.genre || "Постер"
            )}
          </div>

          <div className="details-main">
            <div className="details-top">
              <div className="details-copy">
                <h3 className="details-title">
                  {movie.title}
                  {movie.year ? <span> ({movie.year})</span> : null}
                </h3>
                {movie.originalTitle && movie.originalTitle !== movie.title ? (
                  <p className="details-original-title">{movie.originalTitle}</p>
                ) : null}
                <p className="details-subtitle">{metaParts.join(" • ") || "Без жанра и даты"}</p>
                {movie.director ? (
                  <p className="details-director">
                    <strong>Режиссёр:</strong> {movie.director}
                  </p>
                ) : null}
                {proposerLabel ? (
                  <p className="details-proposer">
                    <strong>Предложил:</strong>{" "}
                    <span className="user-inline">
                      <UserAvatar user={proposerAvatarUser} size="xs" />
                      <span>{proposerLabel}</span>
                    </span>
                  </p>
                ) : null}
                <p className="details-notes">{movie.notes || "Описание пока не добавлено."}</p>
              </div>

              <div className="details-side">
                {planned ? (
                  <>
                    <div className="details-score-block">
                      <div className="planned-pill details-planned-pill">По плану</div>
                    </div>
                    <div className="details-actions">
                      {currentUser ? (
                        <button
                          className="button button-primary details-mark-watched"
                          type="button"
                          onClick={() => {
                            setDetailsMovieId(null);
                            void markMovieWatched(movie.id);
                          }}
                        >
                          <span className="button-content">
                            <span className="button-icon" aria-hidden="true">✓</span>
                            <span>Посмотрели</span>
                          </span>
                        </button>
                      ) : null}
                      {movie.tmdbId ? (
                        <a
                          className="ghost-link details-tmdb-link"
                          href={`https://www.themoviedb.org/movie/${encodeURIComponent(movie.tmdbId)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          TMDB ↗
                        </a>
                      ) : null}
                      {isAdmin ? (
                        <button
                          className="button button-secondary details-edit"
                          type="button"
                          onClick={() => {
                            setDetailsMovieId(null);
                            setEditMovieId(movie.id);
                          }}
                        >
                          <span className="button-content">
                            <span className="button-icon" aria-hidden="true">✎</span>
                            <span>Редактировать</span>
                          </span>
                        </button>
                      ) : null}
                      {isAdmin || canDeletePlannedOwn ? (
                        <button
                          className="ghost-link details-delete"
                          type="button"
                          onClick={() => {
                            setDetailsMovieId(null);
                            void deleteMovie(movie.id);
                          }}
                        >
                          <span className="button-content">
                            <span className="button-icon" aria-hidden="true">⌫</span>
                            <span>Удалить фильм</span>
                          </span>
                        </button>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="details-score-block">
                      <div className="score-pill details-score-pill">{getAverageRating(movie).toFixed(1)}</div>
                    </div>
                    <div className="details-actions">
                      <div className="rate-user-actions">
                        <button
                          className="button button-secondary details-rate"
                          type="button"
                          onClick={() => {
                            setDetailsMovieId(null);
                            if (!currentUser) {
                              setAuthOpen(true);
                            } else {
                              setRatingMovieId(movie.id);
                            }
                          }}
                        >
                          <span className="button-content">
                            <span className="button-icon" aria-hidden="true">★</span>
                            <span>{currentUserRating ? "Изменить" : "Оценить"}</span>
                          </span>
                        </button>
                      </div>
                      {movie.tmdbId ? (
                        <a
                          className="ghost-link details-tmdb-link"
                          href={`https://www.themoviedb.org/movie/${encodeURIComponent(movie.tmdbId)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          TMDB ↗
                        </a>
                      ) : null}
                      {isAdmin ? (
                        <>
                          <button
                            className="button button-secondary details-edit"
                            type="button"
                            onClick={() => {
                              setDetailsMovieId(null);
                              setEditMovieId(movie.id);
                            }}
                          >
                            <span className="button-content">
                              <span className="button-icon" aria-hidden="true">✎</span>
                              <span>Редактировать</span>
                            </span>
                          </button>
                          <button
                            className="ghost-link details-delete"
                            type="button"
                            onClick={() => {
                              setDetailsMovieId(null);
                              void deleteMovie(movie.id);
                            }}
                          >
                            <span className="button-content">
                              <span className="button-icon" aria-hidden="true">⌫</span>
                              <span>Удалить фильм</span>
                            </span>
                          </button>
                        </>
                      ) : null}
                    </div>
                  </>
                )}
              </div>
            </div>

            {!planned ? (
              <div className="details-ratings">
                <section className="details-ratings-block">
                  <h3>Оценки пользователей</h3>
                  {ratingEntries.length ? (
                    <ul>
                      {ratingEntries.map(([userId, item]) => {
                        const user = users.find((entry) => entry.id === userId);
                        return (
                          <li key={userId}>
                            <span className="user-inline">
                              <UserAvatar user={user} size="xs" />
                              <span>{item.label}</span>
                            </span>
                            <strong>{Number(item.value).toFixed(1)}</strong>
                            {isAdmin ? (
                              <button
                                className="icon-button details-rating-delete"
                                type="button"
                                aria-label={`Удалить оценку ${item.label}`}
                                onClick={() => void deleteRating(movie.id, userId)}
                              >
                                ×
                              </button>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="panel-hint">Пока нет.</p>
                  )}
                </section>
              </div>
            ) : null}
          </div>
        </div>
        </div>
      </div>
    </ModalDialog>
  );
}
