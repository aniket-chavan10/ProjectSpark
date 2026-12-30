import React, { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  LuAward,
  LuBan,
  LuCalendarCog,
  LuCalendarRange,
  LuDatabaseBackup,
  LuHandshake,
  LuHistory,
  LuImages,
  LuInbox,
  LuKeyRound,
  LuLayoutDashboard,
  LuMegaphone,
  LuSparkles,
  LuTrophy,
  LuUserCog,
  LuUserPlus,
  LuUsers,
  LuUsersRound,
} from "react-icons/lu";
import AppShell from "../components/layout/AppShell";
import Overview from "../components/MasterAdminDashboard/Overview";
import TeamRequests from "../components/MasterAdminDashboard/TeamRequests";
import TournamentScheduler from "../components/MasterAdminDashboard/TournamentScheduler";
import Announcements from "../components/MasterAdminDashboard/Announcements";
import HomeBannerAdmin from "../components/MasterAdminDashboard/HomeBannerAdmin";
import BackupsAdmin from "../components/MasterAdminDashboard/BackupsAdmin";
import Bans from "../components/MasterAdminDashboard/Bans";
import RankingPoints from "../components/MasterAdminDashboard/RankingPoints";
import AwardsAdmin from "../components/MasterAdminDashboard/AwardsAdmin";
import MonthlyCardsAdmin from "../components/MasterAdminDashboard/MonthlyCardsAdmin";
import SponsorsAdmin from "../components/MasterAdminDashboard/SponsorsAdmin";
import AssociationTeams from "../components/MasterAdminDashboard/AssociationTeams";
import AssociationPlayers from "../components/MasterAdminDashboard/AssociationPlayers";
import AssociationSchedules from "../components/MasterAdminDashboard/AssociationSchedules";
import Hosts from "../components/MasterAdminDashboard/Hosts";
import Results from "../components/MasterAdminDashboard/Results";
import BulkTeamEntry from "../components/MasterAdminDashboard/BulkTeamEntry";
import ChangePasswordCard from "../components/ui/ChangePasswordCard";
import masterAdminApi from "../api/masterAdminApi";
import { associationApi } from "../api/sparkApi";

const TITLES = {
  overview: "Overview",
  "all-teams": "Teams",
  hosts: "Hosts",
  results: "Past results",
  teamRequests: "Team requests",
  managePlayers: "Players",
  tournamentManager: "Tournaments",
  bulkEntry: "Bulk registration",
  schedules: "Season schedule",
  rankings: "Rankings and points",
  awards: "Awards",
  monthlyCards: "Monthly Stars",
  announcements: "Announcements",
  homeBanner: "Home banner & ticker",
  bans: "Bans",
  sponsors: "Sponsors",
  backups: "Backups",
  account: "Account & password",
};

const MasterAdminDashboard = () => {
  const [active, setActive] = useState("overview");
  const [pending, setPending] = useState(0);
  const [teamFocus, setTeamFocus] = useState(null); // a team to open on the Teams screen (from Players, Hosts ...)
  const navigate = useNavigate();

  const signedIn = !!localStorage.getItem("masterAuthToken");

  useEffect(() => {
    if (!signedIn) return;
    masterAdminApi
      .getAllVillages()
      .then((r) => setPending((r.data || []).filter((v) => v.status === "pending").length))
      .catch(() => {});
  }, [signedIn, active]);

  if (!signedIn) return <Navigate to="/ma-signin" replace />;

  const logout = () => {
    localStorage.removeItem("masterAuthToken");
    navigate("/ma-signin");
  };

  // one way to move between screens; a screen can also ask for a team to be opened
  const go = (screen, teamId) => {
    setTeamFocus(screen === "all-teams" && teamId ? teamId : null);
    setActive(screen);
  };

  const groups = [
    { items: [{ id: "overview", label: "Overview", icon: LuLayoutDashboard }] },
    {
      label: "Members",
      items: [
        { id: "teamRequests", label: "Team requests", icon: LuInbox, badge: pending },
        { id: "all-teams", label: "Teams", icon: LuUsersRound },
        { id: "managePlayers", label: "Players", icon: LuUsers },
      ],
    },
    {
      label: "Competition",
      items: [
        { id: "tournamentManager", label: "Tournaments", icon: LuCalendarCog },
        { id: "bulkEntry", label: "Bulk registration", icon: LuUserPlus },
        { id: "hosts", label: "Hosts", icon: LuUserCog },
        { id: "results", label: "Past results", icon: LuHistory },
        { id: "schedules", label: "Season schedule", icon: LuCalendarRange },
        { id: "rankings", label: "Rankings and points", icon: LuTrophy },
        { id: "awards", label: "Awards", icon: LuAward },
        { id: "monthlyCards", label: "Monthly Stars", icon: LuSparkles },
      ],
    },
    {
      label: "Communication",
      items: [
        { id: "homeBanner", label: "Home banner & ticker", icon: LuImages },
        { id: "announcements", label: "Notices", icon: LuMegaphone },
        { id: "sponsors", label: "Sponsors", icon: LuHandshake },
        { id: "bans", label: "Bans", icon: LuBan },
      ],
    },
    {
      label: "System",
      items: [{ id: "backups", label: "Backups", icon: LuDatabaseBackup }],
    },
  ];

  const screens = {
    overview: <Overview goTo={go} />,
    teamRequests: <TeamRequests />,
    "all-teams": <AssociationTeams key={teamFocus || "list"} goTo={go} focusTeamId={teamFocus} onFocusChange={setTeamFocus} />,
    managePlayers: <AssociationPlayers goTo={go} />,
    hosts: <Hosts onOpenTeam={(id) => go("all-teams", id)} />,
    results: <Results />,
    tournamentManager: <TournamentScheduler />,
    bulkEntry: <BulkTeamEntry />,
    schedules: <AssociationSchedules goTo={go} />,
    rankings: <RankingPoints />,
    awards: <AwardsAdmin />,
    monthlyCards: <MonthlyCardsAdmin />,
    announcements: <Announcements />,
    homeBanner: <HomeBannerAdmin />,
    sponsors: <SponsorsAdmin />,
    bans: <Bans />,
    backups: <BackupsAdmin />,
    account: (
      <div className="max-w-2xl">
        <ChangePasswordCard
          id="master-change-password"
          title="Update password"
          subtitle="Change the password used to sign in to the association (master admin) dashboard."
          onSave={associationApi.updatePassword}
        />
      </div>
    ),
  };

  const profileMenu = [
    { id: "account", label: "Update password", icon: LuKeyRound, onClick: () => go("account") },
  ];

  return (
    <AppShell
      brand={{ name: "Spark", sub: "Association" }}
      groups={groups}
      active={active}
      onSelect={(id) => go(id)}
      user={{ name: "Association", role: "Super admin" }}
      profileMenu={profileMenu}
      onLogout={logout}
      title={TITLES[active] || "Overview"}
    >
      {screens[active]}
    </AppShell>
  );
};

export default MasterAdminDashboard;
