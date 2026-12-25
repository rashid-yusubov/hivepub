export function compareValues(left, right) {
  return String(right).localeCompare(String(left), "ru", { numeric: true });
}

export function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(date);
}

export function formatAccountCreationDate(value) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(date);
}

export function getTodayInputValue() {
  const today = new Date();
  const offsetMs = today.getTimezoneOffset() * 60_000;
  return new Date(today.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function sanitizeYearInput(value) {
  return String(value).replace(/\D+/g, "").slice(0, 4);
}

export function formatRuntime(value) {
  const totalMinutes = Number(value);
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) {
    return "";
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);

  if (hours && minutes) {
    return `${hours} ч ${minutes} мин`;
  }
  if (hours) {
    return `${hours} ч`;
  }
  return `${minutes} мин`;
}

export function normalizeMovieTitle(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("ru");
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Не удалось прочитать файл изображения."));
    reader.readAsDataURL(file);
  });
}

export async function readImageFileAsDataUrl(file, { maxWidth = 800, maxHeight = 1200, quality = 0.85 } = {}) {
  const dataUrl = await readFileAsDataUrl(file);
  if (!dataUrl || file.type === "image/svg+xml") {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      if (!width || !height) {
        resolve(dataUrl);
        return;
      }

      const scale = Math.min(1, maxWidth / width, maxHeight / height);
      const targetWidth = Math.max(1, Math.round(width * scale));
      const targetHeight = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      ctx.drawImage(image, 0, 0, targetWidth, targetHeight);
      const compressed = canvas.toDataURL("image/jpeg", quality);
      resolve(compressed && compressed.length < dataUrl.length ? compressed : dataUrl);
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });
}

export function getReadableError(error) {
  const message = error instanceof Error ? error.message : String(error || "");

  if (message.includes("Missing or insufficient permissions")) {
    return "Firebase пустил во вход, но Firestore rules пока блокируют доступ.";
  }

  if (message.includes("auth/invalid-credential") || message.includes("auth/invalid-login-credentials")) {
    return "Не удалось войти. Проверьте логин и пароль.";
  }

  if (message.includes("auth/network-request-failed")) {
    return "Не удалось связаться с Firebase. Проверьте интернет и настройки проекта.";
  }

  if (message.includes("auth/email-already-in-use")) {
    return "Эта почта уже используется другим аккаунтом.";
  }

  if (message.includes("auth/requires-recent-login")) {
    return "Для смены почты или удаления аккаунта нужно заново войти в систему.";
  }

  if (message.includes("auth/operation-not-allowed")) {
    return "Проверьте, что нужный способ входа включён в Firebase Authentication.";
  }

  return message || "Произошла ошибка.";
}

export function getUserLabel(user) {
  return user?.displayName?.trim() || user?.email || "Пользователь";
}

export function getUserInitial(user) {
  const source = user?.displayName?.trim() || user?.email || "?";
  return source.charAt(0).toUpperCase() || "?";
}

export function getAllRatings(movie) {
  return Object.values(movie?.ratings || {}).map(Number).filter((value) => !Number.isNaN(value));
}

export function getAverageRating(movie) {
  const values = getAllRatings(movie);
  if (!values.length) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function clampRating(value) {
  const number = Number(value);
  if (Number.isNaN(number) || number <= 0) {
    return 0;
  }
  const normalized = Math.min(10, Math.max(0.5, number));
  return Number.isInteger(normalized * 2) ? normalized : 0;
}

export function getRatingToneClass(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return "";
  }
  if (num >= 9) {
    return "rating-tone-gold";
  }
  if (num >= 7) {
    return "rating-tone-green";
  }
  if (num >= 5) {
    return "rating-tone-mid";
  }
  return "rating-tone-low";
}

export function getMaskedUserInfo(isAuthenticated, user, fallbackLabel = "", guestLabel = "Участник клуба") {
  if (!isAuthenticated) {
    return {
      label: guestLabel,
      avatarUser: { displayName: guestLabel }
    };
  }
  const label = user ? getUserLabel(user) : fallbackLabel;
  return {
    label,
    avatarUser: user || (label ? { displayName: label, email: fallbackLabel || label } : null)
  };
}

/** Return the movie's creation timestamp in milliseconds for deterministic date-added sorting. */
export function getCreatedAtMs(movie) {
  const raw = movie?.createdAt;
  if (!raw) return 0;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof raw?.toMillis === "function") return raw.toMillis();
  if (typeof raw?.seconds === "number") {
    return raw.seconds * 1000 + Math.floor((raw.nanoseconds || 0) / 1e6);
  }
  if (typeof raw?._seconds === "number") {
    return raw._seconds * 1000 + Math.floor((raw._nanoseconds || 0) / 1e6);
  }
  return 0;
}
