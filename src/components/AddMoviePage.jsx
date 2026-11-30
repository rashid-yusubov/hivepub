import { useEffect, useRef, useState } from "react";
import { Check, Film, Upload, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { resolveTmdbPosterUrl } from "../lib/tmdb";
import { clampRating, getTodayInputValue, getUserLabel, readImageFileAsDataUrl } from "../lib/utils";
import { UserAvatar } from "./UserAvatar";

export function AddMoviePage() {
  const {
    currentUser,
    isAdmin,
    users,
    tmdbSettings,
    setAddMovieState,
    saveMovie,
    showToast
  } = useApp();

  const [posterFailed, setPosterFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "",
    originalTitle: "",
    tmdbId: "",
    year: "",
    watchedOn: getTodayInputValue(),
    genre: "",
    director: "",
    runtime: "",
    status: "planned",
    poster: "",
    notes: ""
  });
  const [ratingsInput, setRatingsInput] = useState({});
  const titleInputRef = useRef(null);

  useEffect(() => {
    requestAnimationFrame(() => titleInputRef.current?.focus());
  }, []);

  const handleClose = () => {
    setAddMovieState({ open: false, stage: "form" });
  };

  const handlePosterFileChange = async (e) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, { maxWidth: 800, maxHeight: 1200, quality: 0.85 });
      setPosterFailed(false);
      setForm((prev) => ({ ...prev, poster: dataUrl }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось прочитать файл.", "error", "movieAdd");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const effectiveStatus = isAdmin ? form.status : "planned";
    const ratingsMap = new Map();

    if (isAdmin && effectiveStatus !== "planned") {
      for (const user of users) {
        const raw = String(ratingsInput[user.id] || "").trim();
        if (!raw) continue;
        const normalized = clampRating(raw);
        if (!normalized) {
          showToast(`У оценки пользователя ${getUserLabel(user)} должен быть шаг 0.5 (от 0.5 до 10).`, "error", "rating");
          return;
        }
        ratingsMap.set(user.id, {
          userId: user.id,
          userEmail: user.email,
          userLabel: getUserLabel(user),
          value: normalized
        });
      }
    }

    setSubmitting(true);
    try {
      const ok = await saveMovie({
        mode: "create",
        data: { ...form, status: effectiveStatus },
        ratingsMap: effectiveStatus !== "planned" ? ratingsMap : undefined
      });
      if (ok) handleClose();
    } finally {
      setSubmitting(false);
    }
  };

  const posterUrl = form.poster ? resolveTmdbPosterUrl(form.poster, tmdbSettings) : "";
  const effectiveStatus = isAdmin ? form.status : "planned";

  return (
    <main className="board movie-board">
      <form className="movie-page is-editing" onSubmit={handleSubmit}>
        <div className="movie-hero-bleed">
          <div className="movie-hero-ambient" aria-hidden="true" />
          <div className="movie-hero-scrim" aria-hidden="true" />

          <div className="movie-page-wrap movie-hero-content">
            <div className="movie-hero-grid">
              <div className="movie-hero-poster-col">
                <div className={`poster-slot movie-hero-poster${!posterUrl || posterFailed ? " poster-placeholder" : ""}`}>
                  {posterUrl && !posterFailed ? (
                    <img
                      src={posterUrl}
                      alt={form.title ? `Постер: ${form.title}` : "Предпросмотр постера"}
                      onError={() => setPosterFailed(true)}
                    />
                  ) : (
                    <Film size={44} aria-hidden="true" />
                  )}
                </div>

                <div className="movie-inline-poster-controls">
                  <label className="movie-inline-upload-btn">
                    <Upload size={13} aria-hidden="true" />
                    <span>Загрузить фото</span>
                    <input type="file" accept="image/*" hidden onChange={handlePosterFileChange} />
                  </label>
                  <input
                    type="url"
                    className="movie-inline-input movie-inline-poster-url"
                    placeholder="Ссылка на постер..."
                    value={form.poster}
                    onChange={(e) => {
                      setPosterFailed(false);
                      setForm((p) => ({ ...p, poster: e.target.value }));
                    }}
                  />
                </div>
              </div>

              <div className="movie-hero-info movie-inline-edit-info">
                <input
                  ref={titleInputRef}
                  type="text"
                  className="movie-inline-title-input"
                  maxLength={80}
                  required
                  placeholder="Название фильма..."
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                />

                <div className="movie-inline-fields-grid">
                  {isAdmin ? (
                    <label className="movie-inline-field">
                      <span>Статус</span>
                      <select
                        className="movie-inline-input"
                        value={form.status}
                        onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                      >
                        <option value="planned">К просмотру</option>
                        <option value="watched">Просмотрен</option>
                      </select>
                    </label>
                  ) : null}
                  <label className="movie-inline-field">
                    <span>Год</span>
                    <input
                      type="text"
                      className="movie-inline-input"
                      maxLength={4}
                      placeholder="2024"
                      value={form.year}
                      onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
                    />
                  </label>
                  <label className="movie-inline-field">
                    <span>Длительность (мин)</span>
                    <input
                      type="text"
                      className="movie-inline-input"
                      maxLength={3}
                      placeholder="120"
                      value={form.runtime}
                      onChange={(e) => setForm((p) => ({ ...p, runtime: e.target.value }))}
                    />
                  </label>
                  <label className="movie-inline-field">
                    <span>Жанр</span>
                    <input
                      type="text"
                      className="movie-inline-input"
                      maxLength={60}
                      placeholder="драма, триллер"
                      value={form.genre}
                      onChange={(e) => setForm((p) => ({ ...p, genre: e.target.value }))}
                    />
                  </label>
                  <label className="movie-inline-field">
                    <span>Режиссёр</span>
                    <input
                      type="text"
                      className="movie-inline-input"
                      maxLength={80}
                      placeholder="Кристофер Нолан"
                      value={form.director}
                      onChange={(e) => setForm((p) => ({ ...p, director: e.target.value }))}
                    />
                  </label>
                  {effectiveStatus !== "planned" ? (
                    <label className="movie-inline-field">
                      <span>Дата просмотра</span>
                      <input
                        type="date"
                        className="movie-inline-input"
                        value={form.watchedOn}
                        onChange={(e) => setForm((p) => ({ ...p, watchedOn: e.target.value }))}
                      />
                    </label>
                  ) : null}
                </div>

                <label className="movie-inline-field">
                  <span>Описание</span>
                  <textarea
                    className="movie-inline-input movie-inline-textarea"
                    rows={3}
                    maxLength={800}
                    placeholder="Краткое описание фильма..."
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  />
                </label>

                <div className="movie-hero-actions">
                  <button
                    className="movie-action-pill movie-action-pill-primary"
                    type="submit"
                    disabled={submitting}
                  >
                    <Check size={15} aria-hidden="true" />
                    <span>{submitting ? "Сохранение..." : "Добавить фильм"}</span>
                  </button>
                  <button
                    className="movie-action-pill"
                    type="button"
                    disabled={submitting}
                    onClick={handleClose}
                  >
                    <X size={15} aria-hidden="true" />
                    <span>Отмена</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {effectiveStatus !== "planned" && isAdmin ? (
          <div className="movie-page-wrap movie-page-sections">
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
          </div>
        ) : null}
      </form>
    </main>
  );
}
