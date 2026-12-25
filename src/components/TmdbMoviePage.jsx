import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ExternalLink, Film, Play } from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchTmdbMoviePreview, resolveTmdbPosterUrl } from "../lib/tmdb";
import { formatRuntime, getAverageRating } from "../lib/utils";
import { CastCard } from "./movie/CastCard";
import { ListStatusMenu } from "./ListStatusMenu";
import { TrailerDialog } from "./TrailerDialog";

export function TmdbMoviePage() {
  const {
    movies,
    tmdbSettings,
    setTmdbSettings,
    selectedTmdbMovieId,
    closeTmdbMoviePage,
    openMoviePage
  } = useApp();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [posterFailed, setPosterFailed] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  const clubMovie = useMemo(() => {
    if (!selectedTmdbMovieId) return null;
    return movies.find((m) => String(m.tmdbId || "") === String(selectedTmdbMovieId)) || null;
  }, [movies, selectedTmdbMovieId]);

  useEffect(() => {
    setDetails(null);
    setError("");
    setPosterFailed(false);
    setTrailerOpen(false);

    if (!selectedTmdbMovieId) {
      setLoading(false);
      return undefined;
    }

    if (!tmdbSettings?.tmdbToken) {
      setLoading(false);
      setError("Для просмотра страницы фильма нужен токен в настройках.");
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));

    fetchTmdbMoviePreview(selectedTmdbMovieId, tmdbSettings, onProxy)
      .then((data) => {
        if (cancelled) return;
        if (data) setDetails(data);
        else setError("Фильм не найден.");
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Не удалось загрузить фильм.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedTmdbMovieId, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, setTmdbSettings]);

  if (loading) {
    return (
      <main className="board movie-board">
        <div className="movie-page-wrap">
          <button className="movie-back-pill" type="button" onClick={closeTmdbMoviePage}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Назад</span>
          </button>
          <div className="empty-state movie-not-found">
            <h3>Загрузка фильма...</h3>
            <p>Получаем описание, трейлер и актёрский состав.</p>
          </div>
        </div>
      </main>
    );
  }

  if (error || !details) {
    return (
      <main className="board movie-board">
        <div className="movie-page-wrap">
          <button className="movie-back-pill" type="button" onClick={closeTmdbMoviePage}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Назад</span>
          </button>
          <div className="empty-state movie-not-found">
            <h3>Не удалось открыть фильм</h3>
            <p>{error || "Фильм не найден."}</p>
            <button className="button button-primary" type="button" onClick={closeTmdbMoviePage}>
              Назад к поиску
            </button>
          </div>
        </div>
      </main>
    );
  }

  const posterUrl = details.poster ? resolveTmdbPosterUrl(details.poster, tmdbSettings) : "";
  const backdropUrl = details.backdrop || posterUrl;
  const runtimeLabel = formatRuntime(details.runtime);
  const clubAvg = clubMovie && clubMovie.status !== "planned" ? getAverageRating(clubMovie) : 0;
  const displayRating = clubAvg > 0 ? clubAvg : (details.rating || 0);
  const metaParts = [details.genre, details.year, runtimeLabel].filter(Boolean);
  const directorCards = (details.directors || []).map((dir) => ({
    id: dir.id,
    name: dir.name,
    profile: dir.profile,
    role: "Режиссёр"
  }));
  const castCards = (details.cast || []).map((actor) => ({
    id: actor.id || actor.name,
    name: actor.name,
    profile: actor.profile,
    role: actor.character || ""
  }));

  return (
    <main className="board movie-board">
      <article className="movie-page">
        <div className="movie-hero-bleed">
          {backdropUrl ? (
            <div
              className="movie-hero-backdrop"
              style={{ backgroundImage: `url("${backdropUrl.replace(/"/g, '\\"')}")` }}
              aria-hidden="true"
            />
          ) : null}
          <div className="movie-hero-ambient" aria-hidden="true" />
          <div className="movie-hero-scrim" aria-hidden="true" />

          <div className="movie-mobile-top-nav">
            <button
              type="button"
              className="movie-mobile-circle-btn"
              aria-label="Назад"
              onClick={closeTmdbMoviePage}
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="movie-page-wrap movie-hero-content">
            <div className="movie-hero-grid">
              <div className="movie-hero-poster-col">
                <div className={`poster-slot movie-hero-poster${!posterUrl || posterFailed ? " poster-placeholder" : ""}`}>
                  {posterUrl && !posterFailed ? (
                    <img
                      src={posterUrl}
                      alt={`Постер: ${details.title}`}
                      onError={() => setPosterFailed(true)}
                    />
                  ) : (
                    <Film size={44} aria-hidden="true" />
                  )}
                </div>
              </div>

              <div className="movie-hero-info">
                <h1 className="movie-hero-title">{details.title}</h1>
                {details.originalTitle ? (
                  <p className="movie-mobile-subtitle">{details.originalTitle}</p>
                ) : null}

                {metaParts.length ? (
                  <div className="movie-hero-meta-row">
                    <span className="movie-hero-meta-text">{metaParts.join(" • ")}</span>
                  </div>
                ) : null}

                {details.tagline ? (
                  <p className="tmdb-preview-tagline">«{details.tagline}»</p>
                ) : null}

                {details.notes ? (
                  <p className="movie-hero-synopsis">{details.notes}</p>
                ) : null}

                <div className="movie-mobile-summary">
                  <div className="movie-mobile-stats">
                    <div className="movie-mobile-stat">
                      <strong>{displayRating > 0 ? `${displayRating.toFixed(1)} ★` : "—"}</strong>
                      <span>{clubAvg > 0 ? "в клубе" : "рейтинг"}</span>
                    </div>
                    <div className="movie-mobile-stat">
                      <strong>{runtimeLabel || "—"}</strong>
                      <span>длительность</span>
                    </div>
                    <div className="movie-mobile-stat">
                      <strong>{details.year || "—"}</strong>
                      <span>{details.genre ? details.genre.split(",")[0].trim() : "фильм"}</span>
                    </div>
                  </div>

                  {details.trailer ? (
                    <button
                      type="button"
                      className="movie-mobile-primary-cta"
                      onClick={() => setTrailerOpen(true)}
                    >
                      <Play size={16} fill="currentColor" aria-hidden="true" />
                      <span>Смотреть трейлер</span>
                    </button>
                  ) : null}

                  <div className="tmdb-mobile-page-actions">
                    <ListStatusMenu
                      tmdbMovie={details}
                      clubMovie={clubMovie}
                      variant="pill"
                    />
                    {clubMovie ? (
                      <button
                        type="button"
                        className="movie-action-pill"
                        onClick={() => openMoviePage(clubMovie.id)}
                      >
                        <span>Открыть в клубе</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    ) : null}
                    <a
                      className="movie-action-pill tmdb-preview-ext"
                      href={`https://www.themoviedb.org/movie/${encodeURIComponent(details.tmdbId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      <span>TMDB</span>
                    </a>
                  </div>
                </div>

                <div className="movie-hero-actions">
                  <ListStatusMenu
                    tmdbMovie={details}
                    clubMovie={clubMovie}
                    variant="pill"
                  />
                  {clubMovie ? (
                    <button
                      type="button"
                      className="movie-action-pill"
                      onClick={() => openMoviePage(clubMovie.id)}
                    >
                      <span>Открыть</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  ) : null}
                  {details.trailer ? (
                    <button
                      type="button"
                      className="movie-action-pill"
                      onClick={() => setTrailerOpen(true)}
                    >
                      <Play size={14} fill="currentColor" aria-hidden="true" />
                      <span>Трейлер</span>
                    </button>
                  ) : null}
                  <a
                    className="movie-action-pill tmdb-preview-ext"
                    href={`https://www.themoviedb.org/movie/${encodeURIComponent(details.tmdbId)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    <span>TMDB</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="movie-page-wrap movie-page-sections">
          {directorCards.length > 0 ? (
            <section className="movie-clean-section">
              <div className="movie-section-head">
                <h2 className="movie-section-title">Режиссёр</h2>
              </div>
              <div className="movie-cast-grid">
                {directorCards.map((person) => (
                  <CastCard key={person.id} person={person} />
                ))}
              </div>
            </section>
          ) : null}

          {castCards.length > 0 ? (
            <section className="movie-clean-section">
              <div className="movie-section-head">
                <h2 className="movie-section-title">В ролях</h2>
                <span className="movie-section-count">{castCards.length}</span>
              </div>
              <div className="movie-cast-grid">
                {castCards.map((person) => (
                  <CastCard key={person.id} person={person} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </article>

      <TrailerDialog
        open={trailerOpen}
        trailer={details.trailer}
        title={details.title}
        onClose={() => setTrailerOpen(false)}
      />
    </main>
  );
}
