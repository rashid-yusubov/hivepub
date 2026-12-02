import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { ModalDialog, ModalHeader } from "./ModalDialog";

function StarSvg({ fill }) {
  if (fill === "full") {
    return (
      <svg viewBox="0 -960 960 960" fill="currentColor">
        <path d="m233-120 65-281L80-590l288-25 112-265 112 265 288 25-218 189 65 281-247-149-247 149Z" />
      </svg>
    );
  }
  if (fill === "half") {
    return (
      <svg viewBox="0 -960 960 960" fill="currentColor">
        <path d="m606-286-33-144 111-96-146-13-58-136v312l126 77ZM233-120l65-281L80-590l288-25 112-265 112 265 288 25-218 189 65 281-247-149-247 149Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 -960 960 960" fill="currentColor">
      <path d="m233-120 65-281L80-590l288-25 112-265 112 265 288 25-218 189 65 281-247-149-247 149Z" />
    </svg>
  );
}

export function RatingDialog() {
  const { currentUser, movies, ratingMovieId, setRatingMovieId, saveRating } = useApp();
  const movie = movies.find((m) => m.id === ratingMovieId) || null;
  const existingValue = movie && currentUser ? Number(movie.userRatings?.[currentUser.uid]?.value || 0) : 0;

  const [value, setValue] = useState(existingValue);
  const [hoverValue, setHoverValue] = useState(null);
  const [poppingStar, setPoppingStar] = useState(null);

  useEffect(() => {
    setValue(existingValue);
    setHoverValue(null);
  }, [ratingMovieId, existingValue]);

  useEffect(() => {
    if (!movie) return undefined;
    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.code >= "Digit1" && event.code <= "Digit9") {
        event.preventDefault();
        setHoverValue(null);
        setValue(Number(event.code.replace("Digit", "")));
        return;
      }
      if (event.code === "Digit0") {
        event.preventDefault();
        setHoverValue(null);
        setValue(10);
        return;
      }
      if (event.code === "ArrowRight" || event.code === "ArrowUp") {
        event.preventDefault();
        setHoverValue(null);
        setValue((prev) => Math.min(10, (prev || 0) + 0.5));
        return;
      }
      if (event.code === "ArrowLeft" || event.code === "ArrowDown") {
        event.preventDefault();
        setHoverValue(null);
        setValue((prev) => Math.max(0.5, (prev || 1) - 0.5));
        return;
      }
      if (event.code === "Enter" && value > 0) {
        event.preventDefault();
        void saveRating(movie.id, value).then((ok) => {
          if (ok) setRatingMovieId(null);
        });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [movie, value, saveRating, setRatingMovieId]);

  const displayed = hoverValue !== null ? hoverValue : value;

  const getPointerValue = (starIndex, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    return offsetX < rect.width / 2 ? starIndex - 0.5 : starIndex;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!movie) return;
    const ok = await saveRating(movie.id, value);
    if (ok) {
      setRatingMovieId(null);
    }
  };

  return (
    <ModalDialog open={Boolean(movie)} onClose={() => setRatingMovieId(null)}>
      <form className="dialog-card modal-shell rating-form" onSubmit={handleSubmit}>
        <ModalHeader
          title="Оценка фильма"
          subtitle={movie?.title || ""}
          onClose={() => setRatingMovieId(null)}
        />
        <div className="modal-body modal-stack rating-modal-body">
          <div className="rating-stars-panel">
            <div className="rating-stars" aria-label="Оценка фильма" role="group" onMouseLeave={() => setHoverValue(null)}>
              {Array.from({ length: 10 }, (_, idx) => idx + 1).map((star) => {
                const fill = displayed >= star ? "full" : displayed >= star - 0.5 ? "half" : "empty";
                return (
                  <button
                    key={star}
                    type="button"
                    className={`rating-star${poppingStar === star ? " is-popping" : ""}`}
                    data-fill={fill}
                    aria-label={`Поставить ${star}`}
                    onMouseMove={(e) => setHoverValue(getPointerValue(star, e))}
                    onClick={(e) => {
                      setValue(getPointerValue(star, e));
                      setPoppingStar(star);
                      window.setTimeout(() => {
                        setPoppingStar((prev) => (prev === star ? null : prev));
                      }, 260);
                    }}
                  >
                    <span className="rating-star-icon" aria-hidden="true">
                      <StarSvg fill={fill} />
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="rating-value-display">{displayed ? displayed.toFixed(1) : "0.0"}</div>
          </div>

          <div className="dialog-actions rating-actions">
            <button className="button button-primary rating-submit-btn" type="submit">
              Сохранить оценку
            </button>
          </div>
        </div>
      </form>
    </ModalDialog>
  );
}
