import { Check, MessageSquare, Star } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatDate, formatRuntime, getAllRatings, getAverageRating, getMaskedUserInfo, getRatingToneClass } from "../lib/utils";
import { ListStatusMenu } from "./ListStatusMenu";
import { PosterSlot } from "./PosterSlot";
import { UserAvatar } from "./UserAvatar";
import { UserHoverCard } from "./UserHoverCard";

export function MovieCard({ movie, viewMode = "list", showMemberRatings = false, personalOnly = false }) {
  const {
    currentUser,
    isAdmin,
    users,
    tmdbSettings,
    openMoviePage,
    openTmdbMoviePage,
    openProfilePage,
    setRatingMovieId,
    setAuthOpen,
    markMovieWatched
  } = useApp();

  const planned = movie.status === "planned";
  const isClubMovie = movie.isClubMovie !== false;
  const average = getAverageRating(movie);
  const totalRatings = planned ? 0 : getAllRatings(movie).length;
  const currentUserRating = currentUser
    ? (Number(movie.myRating || 0) || movie.userRatings?.[currentUser.uid]?.value || null)
    : null;
  const displayScore = personalOnly ? Number(currentUserRating || 0) : average;

  const openDetails = () => {
    if (personalOnly && !isClubMovie && movie.tmdbId) {
      openTmdbMoviePage(movie.tmdbId);
    } else {
      openMoviePage(movie.id);
    }
  };

  const tmdbArg = movie.tmdbId ? { ...movie, id: movie.tmdbId } : null;
  const clubArg = isClubMovie ? (movie.clubMovie || movie) : null;

  const proposerUser = movie.createdBy ? users.find((u) => u.id === movie.createdBy) : null;
  const { label: proposerLabel, avatarUser: proposerAvatarUser } = getMaskedUserInfo(
    Boolean(currentUser),
    proposerUser,
    movie.createdByLabel
  );
  const hasProposer = Boolean(movie.createdBy || movie.createdByLabel);

  const genreList = (movie.genre || "")
    .split(",")
    .map((g) => g.trim())
    .filter(Boolean);
  const compactGenre = genreList.slice(0, 2).join(", ");
  const metaParts = [];
  if (compactGenre) metaParts.push(compactGenre);
  const runtimeLabel = formatRuntime(movie.runtime);
  if (runtimeLabel) metaParts.push(runtimeLabel);
  if (!planned && movie.watchedOn) metaParts.push(formatDate(movie.watchedOn));
  if (!personalOnly && !planned && totalRatings > 0) metaParts.push(`${totalRatings} оц.`);
  const metaText = metaParts.join(" • ");
  const mobileMetaParts = [];
  if (movie.year) mobileMetaParts.push(movie.year);
  if (compactGenre) mobileMetaParts.push(compactGenre);
  const mobileMetaText = mobileMetaParts.join(" • ");

  const mobileSubParts = [];
  if (runtimeLabel) mobileSubParts.push(runtimeLabel);
  if (!planned && movie.watchedOn) {
    const d = new Date(movie.watchedOn);
    if (!Number.isNaN(d.getTime())) {
      mobileSubParts.push(
        new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", year: "numeric" })
          .format(d)
          .replace(/\s*г\.?$/, "")
      );
    }
  }
  const mobileSubText = mobileSubParts.join(" • ");

  if (viewMode === "grid") {
    return (
      <button
        type="button"
        className="library-grid-card"
        aria-label={`Подробнее о фильме «${movie.title}»${!planned && displayScore > 0 ? `, оценка ${displayScore.toFixed(1)}` : ""}`}
        onClick={openDetails}
      >
        <PosterSlot
          poster={movie.poster}
          tmdbSettings={tmdbSettings}
          alt={`Постер: ${movie.title}`}
        >
          {!planned && displayScore > 0 ? (
            <span className={`profile-movie-badge ${getRatingToneClass(displayScore)}`}>
              <Star size={11} fill="currentColor" aria-hidden="true" />
              <span>{displayScore.toFixed(1)}</span>
            </span>
          ) : null}
        </PosterSlot>
        <div className="library-grid-meta">
          <strong title={movie.title}>{movie.title}</strong>
          <span>
            {planned && !personalOnly
              ? (hasProposer && proposerLabel ? `${movie.year ? `${movie.year} • ` : ""}${proposerLabel}` : (movie.year || movie.genre || "Фильм"))
              : ([movie.year, movie.genre?.split(",")[0]?.trim()].filter(Boolean).join(" • ") || "Фильм")}
          </span>
        </div>
      </button>
    );
  }

  return (
    <article className="library-list-card">
      <PosterSlot
        poster={movie.poster}
        tmdbSettings={tmdbSettings}
        alt={`Постер: ${movie.title}`}
        fallbackText={movie.genre || "Постер"}
        loading="lazy"
      />

      <div className="library-list-body">
        <div className="library-list-head">
          <h2 className="library-list-title">
            <button
              type="button"
              className="library-card-link"
              aria-label={`Подробнее о фильме «${movie.title}»`}
              onClick={openDetails}
            >
              {movie.title}
            </button>
          </h2>
          {movie.year ? <span className="library-list-year">{movie.year}</span> : null}
        </div>

        {metaText ? <p className="library-list-meta library-list-meta-desktop">{metaText}</p> : null}
        {mobileMetaText ? <p className="library-list-meta library-list-meta-mobile">{mobileMetaText}</p> : null}
        {mobileSubText ? <p className="library-list-sub-mobile">{mobileSubText}</p> : null}

        {!personalOnly && planned && hasProposer && proposerLabel ? (
          <div className="library-list-proposer">
            <span className="library-list-proposer-label">Предложил:</span>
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

        {movie.notes ? <p className="library-list-desc">{movie.notes}</p> : null}

        {showMemberRatings && !planned ? (() => {
          const ratingEntries = Object.entries(movie.userRatings || {})
            .filter(([, item]) => Number(item?.value) > 0)
            .sort(([, a], [, b]) => Number(b.value) - Number(a.value));
          const reviewCount = Object.keys(movie.userReviews || {}).length;
          if (!ratingEntries.length && !reviewCount) return null;
          return (
            <div className="ratings-row-users">
              {ratingEntries.map(([uid, entry]) => {
                const matchedUser = users.find((u) => u.id === uid) || null;
                const { label, avatarUser } = getMaskedUserInfo(Boolean(currentUser), matchedUser, entry.label);
                const content = (
                  <>
                    <UserAvatar user={avatarUser} size="xs" />
                    <span className="ratings-user-chip-name">{label}</span>
                    <strong>{Number(entry.value).toFixed(1)}</strong>
                  </>
                );
                return currentUser ? (
                  <button
                    key={uid}
                    type="button"
                    className="ratings-user-chip"
                    onClick={(e) => {
                      e.stopPropagation();
                      openProfilePage(uid);
                    }}
                  >
                    {content}
                  </button>
                ) : (
                  <span key={uid} className="ratings-user-chip is-static">
                    {content}
                  </span>
                );
              })}
              {reviewCount > 0 ? (
                <button
                  type="button"
                  className="ratings-review-count-pill"
                  title="Перейти к комментариям"
                  onClick={(e) => {
                    e.stopPropagation();
                    openMoviePage(movie.id);
                  }}
                >
                  <MessageSquare size={12} aria-hidden="true" />
                  <span>{reviewCount}</span>
                </button>
              ) : null}
            </div>
          );
        })() : null}
      </div>

      <div className="library-list-actions">
        {personalOnly ? (
          planned ? (
            <ListStatusMenu
              tmdbMovie={tmdbArg}
              clubMovie={clubArg}
              variant="list"
            />
          ) : (
            <>
              {displayScore > 0 ? (
                <div
                  className={`library-score-box ${getRatingToneClass(displayScore)}`}
                  aria-label={`Ваша оценка ${displayScore.toFixed(1)} из 10`}
                  title="Ваша оценка"
                >
                  <span className="library-score-value">{displayScore.toFixed(1)}</span>
                </div>
              ) : null}
              {isClubMovie ? (
                <button
                  type="button"
                  className={`library-action-btn library-rate-btn${currentUserRating ? " is-rated-mobile" : ""}`}
                  aria-label={currentUserRating ? `Изменить вашу оценку (${Number(currentUserRating).toFixed(1)})` : "Оценить"}
                  title={currentUserRating ? `Ваша оценка: ${Number(currentUserRating).toFixed(1)}` : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!currentUser) {
                      setAuthOpen(true);
                    } else {
                      setRatingMovieId(movie.id);
                    }
                  }}
                >
                  <Star size={14} fill={currentUserRating ? "currentColor" : "none"} aria-hidden="true" />
                  <span className="library-rate-label-desktop">{currentUserRating ? "Изменить" : "Оценить"}</span>
                  {currentUserRating ? (
                    <span className="library-rate-label-mobile">
                      {Number.isInteger(Number(currentUserRating))
                        ? Number(currentUserRating)
                        : Number(currentUserRating).toFixed(1)}
                    </span>
                  ) : null}
                </button>
              ) : (
                <ListStatusMenu
                  tmdbMovie={tmdbArg}
                  clubMovie={null}
                  variant="list"
                />
              )}
            </>
          )
        ) : planned ? (
          isAdmin ? (
            <button
              type="button"
              className="library-action-btn"
              onClick={(e) => {
                e.stopPropagation();
                void markMovieWatched(movie.id);
              }}
            >
              <Check size={14} aria-hidden="true" />
              <span>Просмотрено</span>
            </button>
          ) : (
            <span className="library-planned-label">В планах</span>
          )
        ) : (
          <>
            {average > 0 ? (
              <div
                className={`library-score-box ${getRatingToneClass(average)}`}
                aria-label={`Средняя оценка ${average.toFixed(1)} из 10${totalRatings ? `, оценок: ${totalRatings}` : ""}`}
                title={totalRatings ? `Оценок: ${totalRatings}` : undefined}
              >
                <span className="library-score-value">{average.toFixed(1)}</span>
              </div>
            ) : null}
            <button
              type="button"
              className={`library-action-btn library-rate-btn${currentUserRating ? " is-rated-mobile" : ""}`}
              aria-label={currentUserRating ? `Изменить вашу оценку (${Number(currentUserRating).toFixed(1)})` : "Оценить"}
              title={currentUserRating ? `Ваша оценка: ${Number(currentUserRating).toFixed(1)}` : undefined}
              onClick={(e) => {
                e.stopPropagation();
                if (!currentUser) {
                  setAuthOpen(true);
                } else {
                  setRatingMovieId(movie.id);
                }
              }}
            >
              <Star size={14} fill={currentUserRating ? "currentColor" : "none"} aria-hidden="true" />
              <span className="library-rate-label-desktop">{currentUserRating ? "Изменить" : "Оценить"}</span>
              {currentUserRating ? (
                <span className="library-rate-label-mobile">
                  {Number.isInteger(Number(currentUserRating))
                    ? Number(currentUserRating)
                    : Number(currentUserRating).toFixed(1)}
                </span>
              ) : null}
            </button>
          </>
        )}
      </div>
    </article>
  );
}
