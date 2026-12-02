import { useEffect, useState } from "react";
import { Film } from "lucide-react";
import { resolveTmdbPosterUrl } from "../lib/tmdb";

/** Shared poster slot with automatic TMDB proxy resolution and fallback placeholder. */
export function PosterSlot({
  poster,
  tmdbSettings,
  alt = "",
  className = "",
  iconSize = 26,
  fallbackText = null,
  loading = "lazy",
  onClick,
  children
}) {
  const [failed, setFailed] = useState(false);
  const posterUrl = poster ? resolveTmdbPosterUrl(poster, tmdbSettings) : "";

  useEffect(() => {
    setFailed(false);
  }, [posterUrl]);

  const isPlaceholder = !posterUrl || failed;
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      className={`poster-slot ${className}${isPlaceholder && !fallbackText ? " poster-placeholder" : ""}`.trim()}
      onClick={onClick}
    >
      {!isPlaceholder ? (
        <img
          src={posterUrl}
          alt={alt}
          loading={loading}
          onError={() => setFailed(true)}
        />
      ) : fallbackText ? (
        fallbackText
      ) : (
        <Film size={iconSize} aria-hidden="true" />
      )}
      {children}
    </Tag>
  );
}
