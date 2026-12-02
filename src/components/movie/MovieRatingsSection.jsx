import { Star, X } from "lucide-react";
import { getRatingToneClass, getUserLabel } from "../../lib/utils";
import { UserAvatar } from "../UserAvatar";
import { UserHoverCard } from "../UserHoverCard";

/** Participant ratings section supporting both view mode and admin inline editing. */
export function MovieRatingsSection({
  editing,
  formStatus,
  planned,
  users,
  ratingsInput,
  setRatingsInput,
  ratingEntries,
  currentUser,
  isAdmin,
  movieId,
  onDeleteRating
}) {
  if (editing && formStatus !== "planned") {
    return (
      <section className="movie-clean-section">
        <div className="movie-section-head">
          <h2 className="movie-section-title">Оценки участников</h2>
          <span className="movie-section-count">Шаг 0.5 (от 0.5 до 10)</span>
        </div>
        <div className="movie-ratings-row">
          {users.map((user) => (
            <div key={user.id} className="movie-rating-chip movie-rating-chip-edit">
              <span className="movie-rating-chip-user">
                <UserAvatar user={user} size="xs" />
                <strong>{getUserLabel(user)}</strong>
              </span>
              <input
                type="number"
                className="movie-inline-score-input"
                min="0.5"
                max="10"
                step="0.5"
                placeholder="—"
                value={ratingsInput[user.id] ?? ""}
                onChange={(e) =>
                  setRatingsInput((prev) => ({
                    ...prev,
                    [user.id]: e.target.value
                  }))
                }
              />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (planned) {
    return null;
  }

  return (
    <section className="movie-clean-section">
      <div className="movie-section-head">
        <h2 className="movie-section-title">Оценки участников</h2>
        <span className="movie-section-count">Всего: {ratingEntries.length}</span>
      </div>
      {!ratingEntries.length ? (
        <p className="panel-hint">Оценок пока нет.</p>
      ) : (
        <div className="movie-ratings-row">
          {ratingEntries.map(([userId, item], index) => {
            const matchedUser = currentUser ? (users.find((u) => u.id === userId) || null) : null;
            const label = currentUser
              ? (matchedUser ? getUserLabel(matchedUser) : (item.userLabel || item.userEmail || userId))
              : `Участник #${index + 1}`;
            const avatarUser = currentUser
              ? (matchedUser || { displayName: label, email: item.userEmail || label })
              : { displayName: "Участник" };

            return (
              <UserHoverCard
                key={userId}
                userId={currentUser ? userId : ""}
                user={avatarUser}
                fallbackLabel={label}
                className="movie-rating-chip-hover"
              >
                <div className="movie-rating-chip">
                  <span className="movie-rating-chip-user">
                    <UserAvatar user={avatarUser} size="xs" />
                    <strong>{label}</strong>
                  </span>
                  <span className="movie-rating-chip-right">
                    <span className={`movie-rating-chip-score ${getRatingToneClass(item.value)}`}>
                      <Star size={11} fill="currentColor" aria-hidden="true" />
                      <span>{Number(item.value || 0).toFixed(1)}</span>
                    </span>
                    {isAdmin ? (
                      <button
                        className="movie-rating-chip-delete"
                        type="button"
                        title="Удалить оценку"
                        aria-label={`Удалить оценку пользователя ${label}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteRating(movieId, userId);
                        }}
                      >
                        <X size={13} />
                      </button>
                    ) : null}
                  </span>
                </div>
              </UserHoverCard>
            );
          })}
        </div>
      )}
    </section>
  );
}
