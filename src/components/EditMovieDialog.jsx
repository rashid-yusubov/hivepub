import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { clampRating, getTodayInputValue, getUserLabel, readImageFileAsDataUrl } from "../lib/utils";
import { ModalDialog, ModalHeader } from "./ModalDialog";
import { UserAvatar } from "./UserAvatar";

export function EditMovieDialog() {
  const { isAdmin, users, movies, editMovieId, setEditMovieId, saveMovie, showToast } = useApp();
  const movie = isAdmin ? movies.find((m) => m.id === editMovieId) || null : null;

  const [form, setForm] = useState({
    title: "",
    originalTitle: "",
    tmdbId: "",
    year: "",
    watchedOn: getTodayInputValue(),
    genre: "",
    director: "",
    runtime: "",
    status: "watched",
    createdBy: "",
    poster: "",
    notes: ""
  });
  const [ratingsInput, setRatingsInput] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (movie) {
      setForm({
        title: movie.title || "",
        originalTitle: movie.originalTitle || "",
        tmdbId: movie.tmdbId || "",
        year: movie.year || "",
        watchedOn: movie.watchedOn || getTodayInputValue(),
        genre: movie.genre || "",
        director: movie.director || "",
        runtime: movie.runtime || "",
        status: movie.status === "planned" ? "planned" : "watched",
        createdBy: movie.createdBy || "",
        poster: movie.poster || "",
        notes: movie.notes || ""
      });
      const initialRatings = {};
      users.forEach((u) => {
        const val = movie.userRatings?.[u.id]?.value;
        initialRatings[u.id] = val ? String(val) : "";
      });
      setRatingsInput(initialRatings);
    }
  }, [movie, users]);

  const handlePosterFileChange = async (e) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, { maxWidth: 800, maxHeight: 1200, quality: 0.85 });
      setForm((prev) => ({ ...prev, poster: dataUrl }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось прочитать файл.", "error", "movieEdit");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!movie || !isAdmin) return;

    const ratingsMap = new Map();
    for (const user of users) {
      const raw = String(ratingsInput[user.id] || "").trim();
      if (!raw) continue;
      const normalized = clampRating(raw);
      if (!normalized) {
        showToast(`У оценки пользователя ${user.email} должен быть шаг 0.5.`, "error", "rating");
        return;
      }
      ratingsMap.set(user.id, {
        userId: user.id,
        userEmail: user.email,
        userLabel: getUserLabel(user),
        value: normalized
      });
    }

    setSubmitting(true);
    try {
      const ok = await saveMovie({
        mode: "edit",
        movieId: movie.id,
        data: form,
        ratingsMap
      });
      if (ok) setEditMovieId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={Boolean(movie)} onClose={() => setEditMovieId(null)}>
      <form className="dialog-card modal-shell movie-form edit-movie-form" onSubmit={handleSubmit}>
        <ModalHeader
          title="Редактирование фильма"
          subtitle={movie?.title || ""}
          onClose={() => setEditMovieId(null)}
        />
        <div className="modal-body modal-stack">
          <div className="field-grid">
          <label>
            <span>Название фильма</span>
            <input
              type="text"
              maxLength={80}
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </label>
          <label>
            <span>Год</span>
            <input
              type="number"
              min={1900}
              max={2100}
              value={form.year}
              onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
            />
          </label>
          <label>
            <span>Дата просмотра</span>
            <input
              type="date"
              value={form.watchedOn}
              onChange={(e) => setForm((p) => ({ ...p, watchedOn: e.target.value }))}
            />
          </label>
          <label>
            <span>Жанр</span>
            <input
              type="text"
              maxLength={80}
              value={form.genre}
              onChange={(e) => setForm((p) => ({ ...p, genre: e.target.value }))}
            />
          </label>
          <label>
            <span>Режиссёр</span>
            <input
              type="text"
              maxLength={80}
              value={form.director}
              onChange={(e) => setForm((p) => ({ ...p, director: e.target.value }))}
            />
          </label>
          <label>
            <span>Длительность (мин)</span>
            <input
              type="number"
              min={1}
              max={999}
              value={form.runtime}
              onChange={(e) => setForm((p) => ({ ...p, runtime: e.target.value }))}
            />
          </label>
          <label>
            <span>Статус</span>
            <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
              <option value="watched">Просмотрен</option>
              <option value="planned">По плану</option>
            </select>
          </label>
          <label>
            <span>Кто предложил</span>
            <select value={form.createdBy} onChange={(e) => setForm((p) => ({ ...p, createdBy: e.target.value }))}>
              <option value="">Не указан</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{getUserLabel(u)}</option>
              ))}
              {form.createdBy && !users.some((u) => u.id === form.createdBy) ? (
                <option value={form.createdBy}>{movie?.createdByLabel || form.createdBy}</option>
              ) : null}
            </select>
          </label>
          <label>
            <span>Ссылка на постер</span>
            <input
              type="url"
              placeholder="https://..."
              value={form.poster}
              onChange={(e) => setForm((p) => ({ ...p, poster: e.target.value }))}
            />
          </label>
          <label>
            <span>Или загрузить постер</span>
            <input type="file" accept="image/*" onChange={handlePosterFileChange} />
          </label>
        </div>

        <label className="notes-field">
          <span>Описание</span>
          <textarea
            rows={3}
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
          />
        </label>

        <div className="ratings-section">
          <div className="ratings-header">
            <div>
              <h3>Оценки пользователей</h3>
              <p>Здесь можно сразу поправить уже выставленные оценки.</p>
            </div>
          </div>
          <div className="ratings-grid">
            {users.map((user) => (
              <label key={user.id} className="rating-card">
                <span className="rating-user">
                  <UserAvatar user={user} size="xs" className="rating-avatar" />
                  <span className="rating-name">{getUserLabel(user)}</span>
                </span>
                <input
                  className="rating-input"
                  type="number"
                  min={1}
                  max={10}
                  step={0.5}
                  placeholder="8.5"
                  value={ratingsInput[user.id] || ""}
                  onChange={(e) => setRatingsInput((prev) => ({ ...prev, [user.id]: e.target.value }))}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="dialog-actions">
          <button className="button button-primary" type="submit" disabled={submitting}>
            <span className="button-content">
              <span className="button-icon" aria-hidden="true">✓</span>
              <span>Сохранить изменения</span>
            </span>
          </button>
          <button className="button button-secondary" type="button" onClick={() => setEditMovieId(null)}>
            <span className="button-content">
              <span className="button-icon" aria-hidden="true">×</span>
              <span>Отмена</span>
            </span>
          </button>
        </div>
        </div>
      </form>
    </ModalDialog>
  );
}
