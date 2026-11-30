import { useState } from "react";
import { Check, Star } from "lucide-react";
import { useApp } from "../context/AppContext";
import { resolveTmdbPosterUrl } from "../lib/tmdb";
import { formatDate, formatRuntime, getAllRatings, getAverageRating, getUserLabel } from "../lib/utils";
import { UserAvatar } from "./UserAvatar";
import { UserHoverCard } from "./UserHoverCard";

export function MovieCard({ movie }) {
  const { currentUser, users, tmdbSettings, openMoviePage, setRatingMovieId, setAuthOpen, markMovieWatched } = useApp();
  const [posterFailed, setPosterFailed] = useState(false);

  const planned = movie.status === "planned";
  const average = getAverageRating(movie);
  const totalRatings = planned ? 0 : getAllRatings(movie).length;
  const currentUserRating = currentUser ? movie.userRatings?.[currentUser.uid]?.value : null;

  const proposerUser = movie.createdBy ? users.find((u) => u.id === movie.createdBy) : null;
  const proposerLabel = proposerUser ? getUserLabel(proposerUser) : movie.createdByLabel;
  const proposerAvatarUser = proposerUser || (proposerLabel ? { displayName: proposerLabel, email: proposerLabel } : null);

  const metaParts = [];
  if (movie.genre) metaParts.push(movie.genre);
  const runtimeLabel = formatRuntime(movie.runtime);
  if (runtimeLabel) metaParts.push(runtimeLabel);
  if (!planned && movie.watchedOn) metaParts.push(formatDate(movie.watchedOn));
  const metaText = metaParts.join(" • ");

  const posterUrl = movie.poster ? resolveTmdbPosterUrl(movie.poster, tmdbSettings) : "";

  return (
    <article
      className="movie-card"
      tabIndex={0}
      role="button"
      aria-label={`Подробнее о фильме «${movie.title}»`}
      onClick={() => openMoviePage(movie.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openMoviePage(movie.id);
        }
      }}
    >
      <div className="poster-slot">
        {posterUrl && !posterFailed ? (
          <img
            src={posterUrl}
            alt={`Постер: ${movie.title}`}
            onError={() => setPosterFailed(true)}
          />
        ) : (
          movie.genre || "Постер"
        )}
      </div>

      <div className="movie-main">
        <div className="movie-copy">
          <div className="movie-title-row">
            <h3>{movie.title}</h3>
            {movie.year ? <span className="movie-year">{movie.year}</span> : null}
          </div>
          <p className="movie-meta">
            {metaText || "Без жанра"}
            {totalRatings ? ` • Оценок: ${totalRatings}` : ""}
          </p>
          {planned && proposerLabel ? (
            <div className="movie-proposer">
              <span className="movie-proposer-label">Предложил:</span>
              {currentUser ? (
                <UserHoverCard userId={movie.createdBy} user={proposerAvatarUser} fallbackLabel={proposerLabel}>
                  <span className="user-inline movie-proposer-link">
                    <UserAvatar user={proposerAvatarUser} size="xs" />
                    <span>{proposerLabel}</span>
                  </span>
                </UserHoverCard>
              ) : (
                <span className="user-inline">
                  <UserAvatar user={{ displayName: "Участник клуба" }} size="xs" />
                  <span>Участник клуба</span>
                </span>
              )}
            </div>
          ) : null}
          <p className="movie-description">{movie.notes || "Описание пока не добавлено."}</p>
        </div>

        <div className="movie-side">
          {planned ? (
            <>
              <div className="planned-pill">По плану</div>
              {currentUser ? (
                <div className="rate-user-actions">
                  <button
                    className="button button-secondary mark-watched-button"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void markMovieWatched(movie.id);
                    }}
                  >
                    <span className="button-content">
                      <Check size={15} className="button-icon" aria-hidden="true" />
                      <span>Посмотрели</span>
                    </span>
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div className="score-pill">{average.toFixed(1)}</div>
              <div className="rate-user-actions">
                <button
                  className="button button-secondary rate-button"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!currentUser) {
                      setAuthOpen(true);
                    } else {
                      setRatingMovieId(movie.id);
                    }
                  }}
                >
                  <span className="button-content">
                    <Star size={14} className="button-icon" aria-hidden="true" />
                    <span>{currentUserRating ? "Изменить" : "Оценить"}</span>
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
