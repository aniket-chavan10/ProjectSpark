import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { clearTeamSession, getTokenExpiryMs, isTokenValid } from "../utils/session";

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

const readStoredAuth = () => {
  const token = localStorage.getItem("authToken");
  const role = localStorage.getItem("userRole");
  const userId = localStorage.getItem("userId");
  const mustChangePassword = localStorage.getItem("mustChangePassword") === "1";

  if (!token || !role || !userId || !isTokenValid(token)) {
    if (token || role || userId) clearTeamSession();
    return null;
  }
  return { token, role, userId, mustChangePassword };
};

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(readStoredAuth);

  // Sync React auth state -> localStorage
  useEffect(() => {
    if (auth && auth.token && isTokenValid(auth.token)) {
      localStorage.setItem("authToken", auth.token);
      localStorage.setItem("userRole", auth.role);
      localStorage.setItem("userId", auth.userId);
      if (auth.mustChangePassword) {
        localStorage.setItem("mustChangePassword", "1");
      } else {
        localStorage.removeItem("mustChangePassword");
      }
    } else if (!auth) {
      clearTeamSession();
    }
  }, [auth]);

  // Automatically log out right when the JWT expires
  useEffect(() => {
    if (!auth?.token) return undefined;
    const exp = getTokenExpiryMs(auth.token);
    if (exp == null) return undefined;
    const msLeft = exp - Date.now();
    if (msLeft <= 0) {
      clearTeamSession();
      setAuth(null);
      return undefined;
    }
    const timer = setTimeout(() => {
      clearTeamSession();
      setAuth(null);
    }, Math.min(msLeft, 2147483647));
    return () => clearTimeout(timer);
  }, [auth?.token]);

  // Keep multiple open browser tabs in sync when logging in or logging out
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "authToken" || e.key === null) {
        setAuth(readStoredAuth());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const login = useCallback((authData) => {
    setAuth({ ...authData, mustChangePassword: Boolean(authData?.mustChangePassword) });
  }, []);

  const clearMustChangePassword = useCallback(() => {
    localStorage.removeItem("mustChangePassword");
    setAuth((prev) => (prev ? { ...prev, mustChangePassword: false } : prev));
  }, []);

  const logout = useCallback(() => {
    clearTeamSession();
    setAuth(null);
  }, []);

  return (
    <AuthContext.Provider value={{ auth, login, logout, clearMustChangePassword }}>
      {children}
    </AuthContext.Provider>
  );
};
