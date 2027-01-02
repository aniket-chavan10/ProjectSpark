import React, { useEffect, useLayoutEffect } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import LoginPage from "./pages/LogInPage";
import Home from "./pages/LandingPage";
import SignUpPage from "./pages/SignUpPage";
import MasterAdminDashboard from "./pages/MasterAdminDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import SignInMasterAdmin from "./pages/SignInMasterAdmin";
import MatchRoom from "./pages/match/MatchRoom";
import OverlayPage from "./pages/overlay/OverlayPage";
import OverlayLab from "./pages/overlay/OverlayLab";
import OperatorConsole from "./pages/operator/OperatorConsole";
import ResultsPage from "./pages/public/ResultsPage";
import MatchPage from "./pages/public/MatchPage";
import TeamsPage from "./pages/public/TeamsPage";
import TeamPage from "./pages/public/TeamPage";
import PlayersPage from "./pages/public/PlayersPage";
import TournamentsPage from "./pages/public/TournamentsPage";
import TournamentPage from "./pages/public/TournamentPage";
import RankingsPage from "./pages/public/RankingsPage";
import PlayerPage from "./pages/public/PlayerPage";
import AwardsPage from "./pages/public/AwardsPage";
import AwardShow from "./pages/public/AwardShow";
import MonthlyCardsPage from "./pages/public/MonthlyCardsPage";
import NoticesPage from "./pages/public/NoticesPage";
import NewsPage from "./pages/public/NewsPage";
import NotFoundPage from "./pages/NotFoundPage";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import { AuthProvider } from "./contexts/AuthContext";
import { BrandingProvider } from "./contexts/BrandingContext";
import { TournamentProvider } from "./contexts/TournamentContext";

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useLayoutEffect(() => {
    if (hash) return;
    const reset = () => {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      } catch {
        window.scrollTo(0, 0);
      }
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    reset();
    const raf = requestAnimationFrame(reset);
    return () => cancelAnimationFrame(raf);
  }, [pathname, hash]);

  return null;
}

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <ScrollToTop />
        <AuthProvider>
          <BrandingProvider>
          <ErrorBoundary>
            <Routes>
          {/* Public routes */}
          <Route path="/" element={<Home />} />
          <Route path="/sign-in" element={<LoginPage />} />
          <Route path="/ma-signin" element={<SignInMasterAdmin />} />
          <Route path="/sign-up" element={<SignUpPage />} />

          {/* The public site: finished matches, scorecards, teams, rankings (no login) */}
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/matches/:id" element={<MatchPage />} />
          <Route path="/teams" element={<TeamsPage />} />
          <Route path="/teams/:id" element={<TeamPage />} />
          <Route path="/players" element={<PlayersPage />} />
          <Route path="/tournaments" element={<TournamentsPage />} />
          <Route path="/tournaments/:id" element={<TournamentPage />} />
          <Route path="/rankings" element={<RankingsPage />} />
          <Route path="/players/:id" element={<PlayerPage />} />
          <Route path="/awards" element={<AwardsPage />} />
          <Route path="/awards/show" element={<AwardShow />} />
          <Route path="/monthly-stars" element={<MonthlyCardsPage />} />
          <Route path="/notices" element={<NoticesPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:id" element={<NewsPage />} />

          {/* Broadcast score bar for the streaming software: public, no login */}
          <Route path="/overlay/:matchId" element={<OverlayPage />} />

          {/* A test bench for the broadcast themes: a made-up match, no server needed */}
          <Route path="/overlay-lab" element={<OverlayLab />} />

          {/* The graphics operator's own console. The key in the scorer's link is the login, for this match only */}
          <Route path="/operator/:matchId" element={<OperatorConsole />} />

          {/* Protected routes */}
          <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
            <Route
              path="/admin-dashboard"
              element={
                <TournamentProvider>
                  <AdminDashboard />
                </TournamentProvider>
              }
            />
          </Route>

            <Route
              path="/master-admin"
              element={<MasterAdminDashboard />}
            />

          {/* The scorer opens a match in its own tab: squads, toss, scoring */}
          <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
            <Route path="/match/:fixtureId" element={<MatchRoom />} />
          </Route>

          {/* Friendly 404 catch-all */}
          <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </ErrorBoundary>
          </BrandingProvider>
        </AuthProvider>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
