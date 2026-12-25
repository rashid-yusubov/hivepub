import { useEffect, useState } from "react";
import { Check, MessageSquare, Pencil, Star, Trash2, X } from "lucide-react";
import { getRatingToneClass, getUserLabel } from "../../lib/utils";
import { UserAvatar } from "../UserAvatar";
import { UserHoverCard } from "../UserHoverCard";

/** Authenticated-only movie reviews section (1 review per member with rating badge). */
export function MovieReviewsSection({
  movie,
  users,
  currentUser,
  isAdmin,
  editing,
  onSaveReview,
  onDeleteReview
}) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const ownReview = currentUser ? movie?.userReviews?.[currentUser.uid] || null : null;

  useEffect(() => {
    setComposerOpen(false);
    setDraft("");
    setSaving(false);
  }, [movie?.id]);

  // Guests must not see member reviews
  if (!currentUser || editing || !movie) {
    return null;
  }

  const reviewEntries = Object.values(movie.userReviews || {}).sort((a, b) => {
    if (a.userId === currentUser.uid) return -1;
    if (b.userId === currentUser.uid) return 1;
    return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
  });

  const openComposer = (initialText = "") => {
    setDraft(initialText);
    setComposerOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const ok = await onSaveReview(movie.id, draft);
      if (ok) {
        setComposerOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="movie-clean-section movie-reviews-section" aria-label="Комментарии участников">
      <div className="movie-reviews-head">
        <div className="movie-section-head">
          <h2 className="movie-section-title">Комментарии участников</h2>
          <span className="movie-section-count">{reviewEntries.length}</span>
        </div>
        {!composerOpen ? (
          <button
            type="button"
            className="movie-action-pill"
            onClick={() => openComposer(ownReview?.text || "")}
          >
            {ownReview ? <Pencil size={14} aria-hidden="true" /> : <MessageSquare size={14} aria-hidden="true" />}
            <span>{ownReview ? "Изменить комментарий" : "Написать комментарий"}</span>
          </button>
        ) : null}
      </div>

      {composerOpen ? (
        <form className="movie-review-composer" onSubmit={handleSubmit}>
          <textarea
            className="movie-review-textarea"
            rows={4}
            maxLength={1500}
            placeholder="Поделитесь впечатлениями о фильме..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            autoFocus
          />
          <div className="movie-review-composer-foot">
            <span className="movie-review-counter">{draft.length} / 1500</span>
            <div className="movie-review-composer-actions">
              <button
                type="button"
                className="movie-action-pill"
                disabled={saving}
                onClick={() => setComposerOpen(false)}
              >
                <X size={14} aria-hidden="true" />
                <span>Отмена</span>
              </button>
              <button
                type="submit"
                className="movie-action-pill movie-action-pill-primary"
                disabled={saving || !draft.trim()}
              >
                <Check size={14} aria-hidden="true" />
                <span>{saving ? "Сохранение..." : ownReview ? "Сохранить" : "Опубликовать"}</span>
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {!reviewEntries.length && !composerOpen ? (
        <p className="panel-hint">Комментариев пока нет. Будьте первым, кто оставит комментарий!</p>
      ) : reviewEntries.length ? (
        <div className="movie-reviews-list">
          {reviewEntries.map((item) => {
            const matchedUser = users.find((u) => u.id === item.userId) || null;
            const label = matchedUser ? getUserLabel(matchedUser) : (item.label || item.userEmail || item.userId);
            const avatarUser = matchedUser || { displayName: label, email: item.userEmail || label };
            const authorRating = movie.userRatings?.[item.userId]?.value;
            const isOwn = item.userId === currentUser.uid;
            const canDelete = isOwn || isAdmin;
            const dateLabel = item.updatedAtMs
              ? new Date(item.updatedAtMs).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })
              : "";

            return (
              <article key={item.userId} className={`movie-review-card${isOwn ? " is-own" : ""}`}>
                <header className="movie-review-card-head">
                  <UserHoverCard
                    userId={item.userId}
                    user={avatarUser}
                    fallbackLabel={label}
                    className="movie-review-author-hover"
                  >
                    <span className="movie-review-author">
                      <UserAvatar user={avatarUser} size="sm" />
                      <span className="movie-review-author-meta">
                        <strong>{label}</strong>
                        {dateLabel ? <span className="movie-review-date">{dateLabel}</span> : null}
                      </span>
                    </span>
                  </UserHoverCard>

                  <div className="movie-review-card-right">
                    {authorRating ? (
                      <span className={`movie-rating-chip-score ${getRatingToneClass(authorRating)}`}>
                        <Star size={11} fill="currentColor" aria-hidden="true" />
                        <span>{Number(authorRating).toFixed(1)}</span>
                      </span>
                    ) : null}
                    {isOwn && !composerOpen ? (
                      <button
                        type="button"
                        className="movie-review-icon-btn"
                        title="Редактировать комментарий"
                        aria-label="Редактировать комментарий"
                        onClick={() => openComposer(item.text)}
                      >
                        <Pencil size={14} />
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        className="movie-review-icon-btn is-danger"
                        title="Удалить комментарий"
                        aria-label={`Удалить комментарий пользователя ${label}`}
                        onClick={() => void onDeleteReview(movie.id, item.userId)}
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : null}
                  </div>
                </header>
                <p className="movie-review-text">{item.text}</p>
              </article>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
