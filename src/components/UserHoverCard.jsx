import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Star } from "lucide-react";
import { useApp } from "../context/AppContext";
import { getRatingToneClass, getUserLabel } from "../lib/utils";
import { UserAvatar } from "./UserAvatar";

export function UserHoverCard({ userId, user, fallbackLabel = "", className = "", children }) {
  const { currentUser, users, movies, openProfilePage } = useApp();
  const [hovered, setHovered] = useState(false);
  const [coords, setCoords] = useState({ left: 0, top: 0, placement: "above" });
  const wrapRef = useRef(null);

  if (!currentUser) {
    return <>{children}</>;
  }

  const resolvedUser = useMemo(() => {
    const fromStore = userId ? users.find((u) => u.id === userId) : null;
    if (fromStore) return fromStore;
    if (user) return user;
    return { displayName: fallbackLabel || "Участник", email: fallbackLabel || "" };
  }, [userId, users, user, fallbackLabel]);

  const stats = useMemo(() => {
    if (!userId) {
      return { ratedCount: 0, proposedCount: 0, avgScore: 0 };
    }
    let ratedCount = 0;
    let scoreSum = 0;
    let proposedCount = 0;

    for (const movie of movies) {
      if (movie.createdBy === userId) proposedCount += 1;
      const r = movie.userRatings?.[userId];
      if (movie.status !== "planned" && r && Number(r.value) > 0) {
        ratedCount += 1;
        scoreSum += Number(r.value);
      }
    }

    return {
      ratedCount,
      proposedCount,
      avgScore: ratedCount ? scoreSum / ratedCount : 0
    };
  }, [movies, userId]);

  function handleMouseEnter() {
    if (wrapRef.current) {
      const rect = wrapRef.current.getBoundingClientRect();
      const popupWidth = 240;
      const halfWidth = popupWidth / 2;
      const centerX = rect.left + rect.width / 2;
      const clampedLeft = Math.max(
        12 + halfWidth,
        Math.min(window.innerWidth - 12 - halfWidth, centerX)
      );
      const showBelow = rect.top < 190;
      setCoords({
        left: clampedLeft,
        top: showBelow ? rect.bottom + 8 : rect.top - 8,
        placement: showBelow ? "below" : "above"
      });
    }
    setHovered(true);
  }

  const displayName = fallbackLabel || getUserLabel(resolvedUser);
  const roleLabel = resolvedUser?.roleView === "admin" ? "Администратор" : "Участник клуба";

  return (
    <span
      ref={wrapRef}
      className={`user-hover-wrap${className ? ` ${className}` : ""}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setHovered(false)}
      onClick={(e) => {
        if (!userId) return;
        e.stopPropagation();
        setHovered(false);
        openProfilePage(userId);
      }}
    >
      {children}

      {hovered && typeof document !== "undefined"
        ? createPortal(
            <div
              className={`user-hover-popup user-hover-popup-${coords.placement}`}
              style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
              role="tooltip"
            >
              <div className="user-hover-head">
                <UserAvatar user={resolvedUser} size="lg" />
                <div className="user-hover-identity">
                  <strong className="user-hover-name">{displayName}</strong>
                  <span className="user-hover-role">{roleLabel}</span>
                </div>
              </div>

              <div className="user-hover-stats">
                <div className="user-hover-stat">
                  <strong>{stats.ratedCount}</strong>
                  <span>Оценок</span>
                </div>
                <div className="user-hover-stat">
                  <strong className={`user-hover-stat-avg ${stats.ratedCount ? getRatingToneClass(stats.avgScore) : ""}`}>
                    {stats.ratedCount ? (
                      <>
                        <Star size={12} fill="currentColor" aria-hidden="true" />
                        <span>{stats.avgScore.toFixed(1)}</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </strong>
                  <span>Средняя</span>
                </div>
                <div className="user-hover-stat">
                  <strong>{stats.proposedCount}</strong>
                  <span>Предложено</span>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </span>
  );
}
