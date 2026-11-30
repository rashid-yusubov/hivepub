import { getUserInitial } from "../lib/utils";

export function UserAvatar({ user, size = "sm", className = "" }) {
  const avatarUrl = user?.photoURL?.trim() || "";
  const initial = getUserInitial(user);
  const sizeClass = size ? `user-avatar-${size}` : "";

  return (
    <span className={`user-avatar ${sizeClass} ${className}`.trim()}>
      {avatarUrl ? <img src={avatarUrl} alt="" /> : initial}
    </span>
  );
}
