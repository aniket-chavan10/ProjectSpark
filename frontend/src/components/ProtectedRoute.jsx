import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { isTokenValid } from "../utils/session";

const ProtectedRoute = ({ allowedRoles, redirectTo = "/sign-in" }) => {
  const { auth, logout } = useAuth();

  if (!auth?.token || !isTokenValid(auth.token)) {
    if (auth?.token) logout();
    return <Navigate to={redirectTo} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(auth.role)) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
