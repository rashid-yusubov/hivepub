import { useRef, useState } from "react";
import { useApp } from "../../context/AppContext";

/** Actor/director card with directional hover preview popup. */
export function CastCard({ person }) {
  const { openPersonPage } = useApp();
  const [hovered, setHovered] = useState(false);
  const [popupPos, setPopupPos] = useState("above"); // "above" | "below"
  const cardRef = useRef(null);

  const numericId = Number(person.id);
  const isClickable = Number.isFinite(numericId) && numericId > 0;

  function handleMouseEnter() {
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      // show below if not enough space above (200px popup height)
      setPopupPos(rect.top < 220 ? "below" : "above");
    }
    setHovered(true);
  }

  function handleOpen() {
    if (!isClickable) return;
    setHovered(false);
    openPersonPage(numericId);
  }

  return (
    <div
      ref={cardRef}
      className={`movie-cast-card${hovered ? " cast-card-hovered" : ""}${isClickable ? " is-clickable" : ""}`}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setHovered(false)}
      onClick={handleOpen}
      onKeyDown={(e) => {
        if (isClickable && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          handleOpen();
        }
      }}
    >
      <div className="movie-cast-photo">
        {person.profile ? (
          <img src={person.profile} alt={person.name} loading="lazy" />
        ) : (
          <span>{person.name.slice(0, 1).toUpperCase()}</span>
        )}
      </div>
      <div className="movie-cast-meta">
        <strong>{person.name}</strong>
        {person.role ? <span>{person.role}</span> : null}
      </div>

      {hovered ? (
        <div className={`cast-popup cast-popup-${popupPos}`}>
          <div className="cast-popup-photo">
            {person.profile ? (
              <img src={person.profile} alt={person.name} />
            ) : (
              <span>{person.name.slice(0, 1).toUpperCase()}</span>
            )}
          </div>
          <div className="cast-popup-info">
            <strong className="cast-popup-name">{person.name}</strong>
            {person.role ? <span className="cast-popup-role">{person.role}</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
