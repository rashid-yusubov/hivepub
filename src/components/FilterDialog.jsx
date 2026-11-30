import { useEffect, useMemo, useState } from "react";
import { useApp } from "../context/AppContext";
import { sanitizeYearInput } from "../lib/utils";
import { ModalDialog, ModalHeader } from "./ModalDialog";

export function FilterDialog() {
  const { movies, filterOpen, setFilterOpen, filterState, updateFilterState, resetFilters } = useApp();

  const [yearFrom, setYearFrom] = useState(filterState.yearFrom);
  const [yearTo, setYearTo] = useState(filterState.yearTo);
  const [genres, setGenres] = useState(filterState.genres);
  const [excludedGenres, setExcludedGenres] = useState(filterState.excludedGenres);
  const [strictMatch, setStrictMatch] = useState(filterState.strictGenreMatch);

  useEffect(() => {
    if (filterOpen) {
      setYearFrom(filterState.yearFrom);
      setYearTo(filterState.yearTo);
      setGenres(filterState.genres);
      setExcludedGenres(filterState.excludedGenres);
      setStrictMatch(filterState.strictGenreMatch);
    }
  }, [filterOpen, filterState]);

  const availableYears = useMemo(() => {
    const years = movies.map((m) => Number(m.year)).filter((y) => !Number.isNaN(y) && y > 0);
    if (!years.length) return { min: 1990, max: new Date().getFullYear() };
    return { min: Math.min(...years), max: Math.max(...years) };
  }, [movies]);

  const allGenres = useMemo(() => {
    return [...new Set(
      movies
        .flatMap((m) => (m.genre || "").split(","))
        .map((g) => g.trim())
        .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, "ru"));
  }, [movies]);

  const handleYearChange = (which, raw) => {
    const clean = sanitizeYearInput(raw);
    let nextFrom = which === "from" ? clean : yearFrom;
    let nextTo = which === "to" ? clean : yearTo;

    const numFrom = Number(nextFrom);
    const numTo = Number(nextTo);
    if (nextFrom && nextTo && !Number.isNaN(numFrom) && !Number.isNaN(numTo) && numFrom > numTo) {
      if (which === "from") nextTo = String(numFrom);
      else nextFrom = String(numTo);
    }
    setYearFrom(nextFrom);
    setYearTo(nextTo);
  };

  const cycleGenre = (genre) => {
    const isIncluded = genres.includes(genre);
    const isExcluded = excludedGenres.includes(genre);
    const nextIncluded = genres.filter((g) => g !== genre);
    const nextExcluded = excludedGenres.filter((g) => g !== genre);

    if (!isIncluded && !isExcluded) {
      setGenres([...nextIncluded, genre].sort((a, b) => a.localeCompare(b, "ru")));
      setExcludedGenres(nextExcluded);
    } else if (isIncluded) {
      setGenres(nextIncluded);
      setExcludedGenres([...nextExcluded, genre].sort((a, b) => a.localeCompare(b, "ru")));
    } else {
      setGenres(nextIncluded);
      setExcludedGenres(nextExcluded);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    updateFilterState({
      yearFrom: yearFrom.trim(),
      yearTo: yearTo.trim(),
      genres,
      excludedGenres,
      strictGenreMatch: strictMatch
    });
    setFilterOpen(false);
  };

  return (
    <ModalDialog open={filterOpen} onClose={() => setFilterOpen(false)}>
      <form className="dialog-card modal-shell filter-card" onSubmit={handleSubmit}>
        <ModalHeader
          title="Фильтры"
          subtitle="Настройте диапазон лет и жанры"
          onClose={() => setFilterOpen(false)}
        />
        <div className="modal-body modal-stack">
          <div className="filter-section">
            <div className="filter-section-head">
              <h3>Год выхода</h3>
              <div className="year-range-label">
                {!yearFrom && !yearTo ? "Любой год" : `${yearFrom || "—"} — ${yearTo || "—"}`}
              </div>
            </div>
            <div className="year-inputs">
              <label>
                <span>От</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder={String(availableYears.min)}
                  aria-label="Год выхода от"
                  value={yearFrom}
                  onChange={(e) => handleYearChange("from", e.target.value)}
                />
              </label>
              <label>
                <span>До</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder={String(availableYears.max)}
                  aria-label="Год выхода до"
                  value={yearTo}
                  onChange={(e) => handleYearChange("to", e.target.value)}
                />
              </label>
            </div>
          </div>

          <div className="filter-section">
            <div className="filter-section-head">
              <h3>Жанры</h3>
              <button
                className="ghost-link small-ghost"
                type="button"
                onClick={() => {
                  setGenres([]);
                  setExcludedGenres([]);
                }}
              >
                Сбросить жанры
              </button>
            </div>
            <label className="filter-mode">
              <input
                type="checkbox"
                checked={strictMatch}
                onChange={(e) => setStrictMatch(e.target.checked)}
              />
              <span className="filter-mode-indicator" aria-hidden="true" />
              <span className="filter-mode-copy">
                <strong>Строгое совпадение</strong>
                <span>Показывать только фильмы с точно выбранными жанрами</span>
              </span>
            </label>
            <div className="genre-options">
              {!allGenres.length ? (
                <div className="empty-state">
                  <h3>Нет жанров</h3>
                  <p>Жанры появятся после добавления фильмов.</p>
                </div>
              ) : (
                allGenres.map((genre) => {
                  const stateName = genres.includes(genre) ? "include" : excludedGenres.includes(genre) ? "exclude" : "neutral";
                  return (
                    <button
                      key={genre}
                      type="button"
                      className={`genre-option${stateName === "include" ? " is-selected" : ""}${stateName === "exclude" ? " is-excluded" : ""}`}
                      data-state={stateName}
                      aria-pressed={stateName === "include"}
                      onClick={() => cycleGenre(genre)}
                    >
                      <span className="genre-option-marker" aria-hidden="true">
                        {stateName === "include" ? "✓" : stateName === "exclude" ? "×" : ""}
                      </span>
                      <span className="genre-option-label">{genre}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="dialog-actions">
            <button className="button button-primary" type="submit">
              <span className="button-content">
                <span className="button-icon" aria-hidden="true">✓</span>
                <span>Применить</span>
              </span>
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                resetFilters();
                setFilterOpen(false);
              }}
            >
              <span className="button-content">
                <span className="button-icon" aria-hidden="true">↺</span>
                <span>Сбросить фильтр</span>
              </span>
            </button>
          </div>
        </div>
      </form>
    </ModalDialog>
  );
}
