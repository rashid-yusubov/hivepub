import { Check, Star } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatDate, formatRuntime, getAllRatings, getAverageRating, getMaskedUserInfo, getRatingToneClass } from "../lib/utils";
import { PosterSlot } from "./PosterSlot";
import { UserAvatar } from "./UserAvatar";
import { UserHoverCard } from "./UserHoverCard";

export function MovieCard({ movie, viewMode = "list" }) {
  const { currentUser, isAdmin, users, tmdbSettings, openMoviePage, setRatingMovieId, setAuthOpen, markMovieWatched } = useApp();

  const planned = movie.status === "planned";
  const average = getAverageRating(movie);
  const totalRatings = planned ? 0 : getAllRatings(movie).length;
  const currentUserRating = currentUser ? movie.userRatings?.[currentUser.uid]?.value : null;

  const proposerUser = movie.createdBy ? users.find((u) => u.id === movie.createdBy) : null;
  const { label: proposerLabel, avatarUser: proposerAvatarUser } = getMaskedUserInfo(
    Boolean(currentUser),
    proposerUser,
    movie.createdByLabel
  );
  const hasProposer = Boolean(movie.createdBy || movie.createdByLabel);

  const metaParts = [];
  if (movie.genre) metaParts.push(movie.genre);
  const runtimeLabel = formatRuntime(movie.runtime);
  if (runtimeLabel) metaParts.push(runtimeLabel);
  if (!planned && movie.watchedOn) metaParts.push(formatDate(movie.watchedOn));
  const metaText = metaParts.join(" • ");

  if (viewMode === "grid") {
    return (
      <button
        type="button"
        className="profile-movie-tile catalog-grid-card"
        aria-label={`Подробнее о фильме «${movie.title}»`}
        onClick={() => openMoviePage(movie.id)}
      >
        <PosterSlot
          poster={movie.poster}
          tmdbSettings={tmdbSettings}
          alt={`Постер: ${movie.title}`}
          className="profile-movie-poster"
        >
          {!planned && average > 0 ? (
            <span className={`profile-movie-badge ${getRatingToneClass(average)}`}>
              <Star size={11} fill="currentColor" aria-hidden="true" />
              <span>{average.toFixed(1)}</span>
            </span>
          ) : null}
        </PosterSlot>
        <div className="profile-movie-meta">
          <strong title={movie.title}>{movie.title}</strong>
          <span>
            {planned
              ? (hasProposer && proposerLabel ? `${movie.year ? `${movie.year} • ` : ""}${proposerLabel}` : (movie.year || movie.genre || "Фильм"))
              : ([movie.year, movie.genre].filter(Boolean).join(" • ") || "Фильм")}
          </span>
        </div>
      </button>
    );
  }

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
      <PosterSlot
        poster={movie.poster}
        tmdbSettings={tmdbSettings}
        alt={`Постер: ${movie.title}`}
        fallbackText={movie.genre || "Постер"}
        loading="eager"
      />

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
          {planned && hasProposer && proposerLabel ? (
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
            isAdmin ? (
              <button
                className="button button-secondary rate-button"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void markMovieWatched(movie.id);
                }}
              >
                <span className="button-content">
                  <Check size={14} className="button-icon" aria-hidden="true" />
                  <span>Просмотрено</span>
                </span>
              </button>
            ) : (
              <div className="planned-pill">{movie.year || "В планах"}</div>
            )
          ) : (
            <>
              <div className={`score-pill ${getRatingToneClass(average)}`}>{average.toFixed(1)}</div>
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
