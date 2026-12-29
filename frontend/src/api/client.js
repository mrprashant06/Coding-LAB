/* codingLAB API client — keeps short-lived access JWT strictly in memory (never localStorage). */
let inMemoryAccessToken = null;
let refreshPromise = null;
let onSessionExpiredCb = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setOnSessionExpired(cb) {
  onSessionExpiredCb = typeof cb === "function" ? cb : null;
}

function readCookie(name) {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : "";
}

async function doRefresh() {
  if (!refreshPromise) {
    refreshPromise = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": readCookie("codinglab_csrf"),
      },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        if (data?.access_token) {
          inMemoryAccessToken = data.access_token;
          return data;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function tryRestoreSession() {
  // Only attempt refresh when the CSRF companion cookie indicates an active refresh session
  if (!readCookie("codinglab_csrf")) return null;
  return doRefresh();
}

export async function apiFetch(path, options = {}, { _retried = false, skipAuthRefresh = false } = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (inMemoryAccessToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  if (path.startsWith("/api/auth/refresh") || path.startsWith("/api/auth/logout")) {
    const csrf = readCookie("codinglab_csrf");
    if (csrf) headers["X-CSRF-Token"] = csrf;
  }

  const res = await fetch(path, {
    credentials: "include",
    ...options,
    headers,
  });

  if (
    res.status === 401 &&
    !_retried &&
    !skipAuthRefresh &&
    !path.startsWith("/api/auth/login") &&
    !path.startsWith("/api/auth/refresh") &&
    !path.startsWith("/api/auth/register") &&
    readCookie("codinglab_csrf")
  ) {
    const refreshed = await doRefresh();
    if (refreshed?.access_token) {
      return apiFetch(path, options, { _retried: true });
    }
    inMemoryAccessToken = null;
    if (onSessionExpiredCb) onSessionExpiredCb();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    err.data = data;
    throw err;
  }
  return data;
}
