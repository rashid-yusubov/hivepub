import { useEffect, useRef, useState } from "react";
import { ArrowLeft, History, Search, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  clearRecentLookupQueries,
  fetchTmdbMovieDetails,
  getRecentLookupQueries,
  resolveTmdbPosterUrl,
  saveRecentLookupQuery,
  searchTmdbMovies
} from "../lib/tmdb";
import { clampRating, getTodayInputValue, getUserLabel, readImageFileAsDataUrl } from "../lib/utils";
import { ModalDialog, ModalHeader } from "./ModalDialog";
import { UserAvatar } from "./UserAvatar";

const INITIAL_FORM = {
  title: "",
  originalTitle: "",
  tmdbId: "",
  year: "",
  watchedOn: getTodayInputValue(),
  genre: "",
  director: "",
  runtime: "",
  poster: "",
  notes: ""
};

export function MovieFormDialog() {
  const {
    currentUser,
    users,
    activeTab,
    tmdbSettings,
    setTmdbSettings,
    addMovieState,
    setAddMovieState,
    saveMovie,
    showToast
  } = useApp();

  const isPlanned = activeTab === "planned";
  const stage = addMovieState.stage || "search";

  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupResults, setLookupResults] = useState([]);
  const [lookupStatus, setLookupStatus] = useState("");
  const [recentQueries, setRecentQueries] = useState(() => getRecentLookupQueries());
  const [loadingMovieId, setLoadingMovieId] = useState(null);

  const [form, setForm] = useState({ ...INITIAL_FORM, watchedOn: getTodayInputValue() });
  const [ratingsInput, setRatingsInput] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const debounceRef = useRef(0);
  const lookupInputRef = useRef(null);
  const titleInputRef = useRef(null);

  useEffect(() => {
    if (addMovieState.open) {
      setLookupQuery("");
      setLookupResults([]);
      setLookupStatus("");
      setRecentQueries(getRecentLookupQueries());
      setForm({ ...INITIAL_FORM, watchedOn: getTodayInputValue() });
      setRatingsInput({});
    }
  }, [addMovieState.open]);

  useEffect(() => {
    if (!addMovieState.open) return;
    requestAnimationFrame(() => {
      if (stage === "form") titleInputRef.current?.focus();
      else lookupInputRef.current?.focus();
    });
  }, [addMovieState.open, stage]);

  const handleClose = () => {
    window.clearTimeout(debounceRef.current);
    setAddMovieState({ open: false, stage: "search" });
  };

  const applyLookupMovie = async (movie) => {
    if (movie?.title) {
      setRecentQueries(saveRecentLookupQuery(movie.title));
    }
    setLoadingMovieId(movie.id);
    try {
      const details = await fetchTmdbMovieDetails(
        movie.id,
        tmdbSettings,
        (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }))
      );
      setForm({
        title: details.title || "",
        originalTitle: details.originalTitle || "",
        tmdbId: details.tmdbId || "",
        year: details.year || "",
        watchedOn: getTodayInputValue(),
        genre: details.genre || "",
        director: details.director || "",
        runtime: details.runtime || "",
        poster: details.poster || "",
        notes: details.notes || ""
      });
      setLookupResults([]);
      setAddMovieState({ open: true, stage: "form" });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось загрузить детали фильма.", "error", "movieAdd");
    } finally {
      setLoadingMovieId(null);
    }
  };

  const runSearch = async (query, { immediateApply = false } = {}) => {
    const clean = query.trim();
    if (!clean) {
      setLookupResults([]);
      setLookupStatus("");
      return;
    }

    if (!tmdbSettings.tmdbToken) {
      setLookupResults([]);
      setLookupStatus("TMDB не настроен. Обратитесь к администратору.");
      showToast("TMDB не настроен. Обратитесь к администратору.", "error", "movieAdd");
      return;
    }

    setLookupResults([]);
    setLookupStatus("Ищем фильмы...");

    try {
      const results = await searchTmdbMovies(
        clean,
        tmdbSettings,
        (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }))
      );
      if (immediateApply) {
        setRecentQueries(saveRecentLookupQuery(clean));
      }
      if (!results.length) {
        setLookupStatus(`По запросу «${clean}» ничего не найдено.`);
        return;
      }
      setLookupStatus("");
      if (immediateApply && results.length === 1) {
        await applyLookupMovie(results[0]);
        return;
      }
      setLookupResults(results);
    } catch (error) {
      setLookupStatus("");
      showToast(error instanceof Error ? error.message : "Не удалось выполнить поиск фильма.", "error", "movieAdd");
    }
  };

  const handleLookupChange = (value) => {
    setLookupQuery(value);
    window.clearTimeout(debounceRef.current);
    if (!value.trim()) {
      setLookupResults([]);
      setLookupStatus("");
      return;
    }
    debounceRef.current = window.setTimeout(() => {
      void runSearch(value, { immediateApply: false });
    }, 260);
  };

  const handlePosterFileChange = async (e) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, { maxWidth: 800, maxHeight: 1200, quality: 0.85 });
      setForm((prev) => ({ ...prev, poster: dataUrl }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось прочитать файл.", "error", "movieAdd");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      showToast("Чтобы добавить фильм, нужно войти в аккаунт.", "error", "movieAdd");
      return;
    }

    const ratingsMap = new Map();
    if (!isPlanned) {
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
    }

    setSubmitting(true);
    try {
      const ok = await saveMovie({
        mode: "create",
        data: { ...form, status: isPlanned ? "planned" : "watched" },
        ratingsMap
      });
      if (ok) {
        handleClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={addMovieState.open} onClose={handleClose} className="movie-search-dialog">
      <form className="dialog-card modal-shell movie-form movie-form-shell" data-stage={stage} onSubmit={handleSubmit}>
        {stage === "search" ? (
          <section className="movie-search-stage">
            <div className="movie-search-panel">
              <label className="movie-search-field">
                <Search size={19} className="movie-search-icon" aria-hidden="true" />
                <input
                  ref={lookupInputRef}
                  type="text"
                  inputMode="search"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder="Найти фильм по названию"
                  value={lookupQuery}
                  onChange={(e) => handleLookupChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void runSearch(lookupQuery, { immediateApply: true });
                    }
                  }}
                />
                <button className="icon-button modal-close movie-search-close" type="button" aria-label="Закрыть" onClick={handleClose}>
                  <X size={18} />
                </button>
              </label>

              <div className="movie-search-body">
                {lookupStatus ? <div className="panel-hint lookup-status">{lookupStatus}</div> : null}

                {!lookupQuery.trim() && recentQueries.length ? (
                  <div className="lookup-recent">
                    <div className="lookup-recent-head">
                      <span>Недавние запросы</span>
                      <button
                        className="lookup-recent-clear"
                        type="button"
                        onClick={() => setRecentQueries(clearRecentLookupQueries())}
                      >
                        Очистить
                      </button>
                    </div>
                    <div className="lookup-recent-list">
                      {recentQueries.map((q) => (
                        <button
                          key={q}
                          className="lookup-recent-item"
                          type="button"
                          onClick={() => {
                            setLookupQuery(q);
                            void runSearch(q, { immediateApply: false });
                          }}
                        >
                          <History size={16} className="lookup-recent-item-icon" aria-hidden="true" />
                          <span>{q}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {lookupResults.length ? (
                  <div className="lookup-results lookup-results-search" aria-live="polite">
                    {lookupResults.map((movie) => (
                      <button
                        key={movie.id}
                        className={`lookup-result lookup-result-search-card${loadingMovieId === movie.id ? " is-loading" : ""}`}
                        type="button"
                        disabled={loadingMovieId === movie.id}
                        onClick={() => void applyLookupMovie(movie)}
                      >
                        <div className="lookup-result-poster">
                          {movie.poster ? (
                            <img src={resolveTmdbPosterUrl(movie.poster, tmdbSettings)} alt={`Постер: ${movie.title}`} />
                          ) : (
                            <span className="lookup-result-poster-fallback">Нет постера</span>
                          )}
                        </div>
                        <div className="lookup-result-copy">
                          <strong>{movie.title}</strong>
                          <span>{[movie.year, movie.rating ? `★ ${movie.rating.toFixed(1)}` : ""].filter(Boolean).join(" • ")}</span>
                        </div>
                        <span className="lookup-result-badge">MOVIE</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        ) : (
          <section className="movie-form-stage">
            <ModalHeader
              title={isPlanned ? "Предложить фильм" : "Новый фильм"}
              subtitle="Проверьте данные и сохраните в коллекцию"
              onClose={handleClose}
              leftAction={
                <button
                  className="icon-button modal-back"
                  type="button"
                  aria-label="Назад к поиску"
                  title="Назад к поиску"
                  onClick={() => setAddMovieState({ open: true, stage: "search" })}
                >
                  <ArrowLeft size={18} />
                </button>
              }
            />
            <div className="modal-body modal-stack">
            <div className="field-grid">
              <label>
                <span>Название фильма</span>
                <input
                  ref={titleInputRef}
                  type="text"
                  maxLength={80}
                  placeholder="Perfect Days"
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
                  placeholder="2023"
                  value={form.year}
                  onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
                />
              </label>
              {!isPlanned ? (
                <label>
                  <span>Дата просмотра</span>
                  <input
                    type="date"
                    value={form.watchedOn}
                    onChange={(e) => setForm((p) => ({ ...p, watchedOn: e.target.value }))}
                  />
                </label>
              ) : null}
              <label>
                <span>Жанр</span>
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Боевик, драма"
                  value={form.genre}
                  onChange={(e) => setForm((p) => ({ ...p, genre: e.target.value }))}
                />
              </label>
              <label>
                <span>Режиссёр</span>
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Вим Вендерс"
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
                  placeholder="124"
                  value={form.runtime}
                  onChange={(e) => setForm((p) => ({ ...p, runtime: e.target.value }))}
                />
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
                placeholder="Короткое описание или впечатление"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </label>

            {!isPlanned ? (
              <div className="ratings-section">
                <div className="ratings-header">
                  <div>
                    <h3>Именные оценки</h3>
                    <p>Пользователи подтягиваются из Firebase Authentication.</p>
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
                        onChange={(e) =>
                          setRatingsInput((prev) => ({ ...prev, [user.id]: e.target.value }))
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="dialog-actions">
              <button className="button button-primary" type="submit" disabled={submitting}>
                <span className="button-content">
                  <span className="button-icon" aria-hidden="true">✓</span>
                  <span>{isPlanned ? "Добавить в план" : "Сохранить"}</span>
                </span>
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => {
                  setForm({ ...INITIAL_FORM, watchedOn: getTodayInputValue() });
                  setRatingsInput({});
                }}
              >
                <span className="button-content">
                  <span className="button-icon" aria-hidden="true">↺</span>
                  <span>Сбросить</span>
                </span>
              </button>
            </div>
            </div>
          </section>
        )}
      </form>
    </ModalDialog>
  );
}
