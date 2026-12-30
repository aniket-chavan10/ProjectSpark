import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import adminApi from "../api/adminApi";
import { useAuth } from "../contexts/AuthContext";
import AuthLayout, { AuthTabs } from "./layout/AuthLayout";
import { LuArrowRight, LuEye, LuEyeOff } from "react-icons/lu";
import { Alert, Button } from "./ui/kit";
import { field, label } from "./ui/classes";

const decodeToken = (token) => {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => `%${("00" + c.charCodeAt(0).toString(16)).slice(-2)}`)
        .join("")
    );
    return JSON.parse(json);
  } catch (error) {
    console.error("Error decoding token:", error);
    return null;
  }
};

// Sign in for a team admin (a team representative, who is also the host when the association reserves dates for the team).
const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await adminApi.loginAdmin({ email, password });

      const { token, team_id, team_name, logo, must_change_password } = response.data;
      const decoded = decodeToken(token);
      const userId = decoded?.id;
      if (!userId) throw new Error("Invalid token: User ID is missing");

      const mustChange = Boolean(must_change_password);
      login({ token, role: "admin", userId, teamId: team_id, teamName: team_name, teamLogo: logo, mustChangePassword: mustChange });
      localStorage.setItem("authToken", token);
      localStorage.setItem("userRole", "admin");
      localStorage.setItem("userId", userId);
      if (mustChange) localStorage.setItem("mustChangePassword", "1");
      else localStorage.removeItem("mustChangePassword");
      if (team_id) localStorage.setItem("teamId", team_id);
      if (team_name) localStorage.setItem("teamName", team_name);
      if (logo) localStorage.setItem("teamLogo", logo);

      navigate("/admin-dashboard");
    } catch (err) {
      console.error("Login error:", err);
      setError("Invalid email or password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      footer={
        <>
          New team?{" "}
          <Link to="/sign-up" className="font-semibold text-[#0b1f3a] hover:underline">
            Register your team
          </Link>
        </>
      }
    >
      <AuthTabs active="team" />

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <div>
          <label htmlFor="login-email" className={label}>
            Email
          </label>
          <input id="login-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={`${field} !h-11 !text-base sm:!text-sm`} placeholder="Enter email address" />
        </div>
        <div>
          <label htmlFor="login-password" className={label}>
            Password
          </label>
          <div className="relative">
            <input id="login-password" type={show ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} !h-11 pr-12 !text-base sm:!text-sm`} placeholder="Enter password" />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Hide password" : "Show password"}
              aria-pressed={show}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-400 transition hover:text-[#0b1f3a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b1f3a]"
            >
              {show ? <LuEyeOff className="h-5 w-5" aria-hidden="true" /> : <LuEye className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
        <Button type="submit" size="lg" busy={isSubmitting} className="w-full !rounded-lg !bg-none !bg-[#0b1f3a] !text-white !shadow-none hover:!bg-[#071529] focus-visible:!ring-[#0b1f3a]" iconRight={LuArrowRight}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
};

export default Login;
