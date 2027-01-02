// Shared client-side JWT session helpers for Team Admin and Master Admin.

export function parseTokenPayload(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

export function getTokenExpiryMs(token) {
  const payload = parseTokenPayload(token);
  if (!payload || typeof payload.exp !== "number") return null;
  return payload.exp * 1000;
}

export function isTokenValid(token, skewMs = 5000) {
  if (!token) return false;
  const exp = getTokenExpiryMs(token);
  if (exp == null) return false;
  return exp > Date.now() + skewMs;
}

export function clearTeamSession() {
  try {
    localStorage.removeItem("authToken");
    localStorage.removeItem("userRole");
    localStorage.removeItem("userId");
    localStorage.removeItem("mustChangePassword");
  } catch {}
}

export function clearMasterSession() {
  try {
    localStorage.removeItem("masterAuthToken");
  } catch {}
}

export function getActiveMasterToken() {
  try {
    const t = localStorage.getItem("masterAuthToken");
    if (isTokenValid(t)) return t;
    if (t) clearMasterSession();
    return null;
  } catch {
    return null;
  }
}

export function getActiveTeamToken() {
  try {
    const t = localStorage.getItem("authToken");
    if (isTokenValid(t)) return t;
    if (t) clearTeamSession();
    return null;
  } catch {
    return null;
  }
}
