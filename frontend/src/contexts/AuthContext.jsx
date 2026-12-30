import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext();

export const useAuth = () => {
  return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(() => {
    const token = localStorage.getItem("authToken");
    const role = localStorage.getItem("userRole");
    const userId = localStorage.getItem("userId");
    const mustChangePassword = localStorage.getItem("mustChangePassword") === "1";

    return token && role && userId ? { token, role, userId, mustChangePassword } : null;
  });

  useEffect(() => {
    if (auth) {
      localStorage.setItem("authToken", auth.token);
      localStorage.setItem("userRole", auth.role);
      localStorage.setItem("userId", auth.userId);
      if (auth.mustChangePassword) {
        localStorage.setItem("mustChangePassword", "1");
      } else {
        localStorage.removeItem("mustChangePassword");
      }
    } else {
      localStorage.removeItem("authToken");
      localStorage.removeItem("userRole");
      localStorage.removeItem("userId");
      localStorage.removeItem("mustChangePassword");
    }
  }, [auth]);

  const login = (authData) => {
    setAuth({ ...authData, mustChangePassword: Boolean(authData?.mustChangePassword) });
  };

  const clearMustChangePassword = () => {
    localStorage.removeItem("mustChangePassword");
    setAuth((prev) => (prev ? { ...prev, mustChangePassword: false } : prev));
  };

  const logout = () => {
    setAuth(null);
  };

  return (
    <AuthContext.Provider value={{ auth, login, logout, clearMustChangePassword }}>
      {children}
    </AuthContext.Provider>
  );
};
