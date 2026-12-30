// What a team's admin (the team representative) does for their own team: players and squads.
// The team always comes from the login token, so none of these calls names a team.
// Every call either returns the data or throws an Error whose message is the reason the server gave.
import axiosInstance from "./axiosConfig";

const run = async (promise) => {
  try {
    const res = await promise;
    return res.data;
  } catch (err) {
    const data = err.response?.data;
    const message = data?.message || data?.error || err.message || "Something went wrong";
    throw Object.assign(new Error(message), { status: err.response?.status });
  }
};

// a player form with an optional photo goes up as multipart
const playerForm = (p) => {
  const form = new FormData();
  const fullName = [p.firstName, p.middleName, p.lastName].filter(Boolean).join(" ").trim() || p.name || "";
  form.append("name", fullName);
  form.append("firstName", p.firstName ?? "");
  form.append("middleName", p.middleName ?? "");
  form.append("lastName", p.lastName ?? "");
  form.append("mobile", p.mobile ?? "");
  form.append("email", p.email ?? "");
  form.append("dateOfBirth", p.dateOfBirth ?? "");
  form.append("playingRole", p.playingRole ?? "");
  form.append("battingStyle", p.battingStyle ?? "");
  form.append("bowlingArm", p.bowlingArm ?? "");
  form.append("bowlingStyle", p.bowlingStyle ?? "");
  form.append("battingPosition", p.battingPosition ?? "");
  form.append("isWicketKeeper", p.isWicketKeeper ? "1" : "0");
  form.append("jerseyNumber", p.jerseyNumber ?? "");
  form.append("city", p.city ?? "");
  form.append("bio", p.bio ?? "");
  if (p.photo) form.append("profile_picture", p.photo);
  return form;
};
const multipart = { headers: { "Content-Type": "multipart/form-data" } };

/** Uploaded photos are served by the backend next to the API. */
export { fileUrl as photoUrl } from "../utils/files";

const teamAdminApi = {
  // players of my team
  listPlayers: () => run(axiosInstance.get("/team-admin/players")),
  addPlayer: (player) => run(axiosInstance.post("/team-admin/players", playerForm(player), multipart)),
  updatePlayer: (id, player) => run(axiosInstance.put(`/team-admin/players/${id}`, playerForm(player), multipart)),
  removePlayer: (id) => run(axiosInstance.delete(`/team-admin/players/${id}`)),

  // the team's own default squad (always editable, even before joining a tournament)
  getTeamSquad: () => run(axiosInstance.get("/team-admin/squad")),
  saveTeamSquad: (squad) => run(axiosInstance.put("/team-admin/squad", squad)),

  // tournaments my team is in, my fixtures there, and the squad (playing XI + reserves)
  myTournaments: () => run(axiosInstance.get("/team-admin/tournaments")),
  myMatches: (tournamentId) => run(axiosInstance.get(`/team-admin/tournaments/${tournamentId}/matches`)),
  getTournamentSquad: (tournamentId) => run(axiosInstance.get(`/team-admin/tournaments/${tournamentId}/squad`)),
  saveTournamentSquad: (tournamentId, squad) => run(axiosInstance.put(`/team-admin/tournaments/${tournamentId}/squad`, squad)),

  // the squad for one match (changeable until the toss)
  getMatchSquad: (fixtureId) => run(axiosInstance.get(`/team-admin/matches/${fixtureId}/squad`)),
  saveMatchSquad: (fixtureId, squad) => run(axiosInstance.put(`/team-admin/matches/${fixtureId}/squad`, squad)),
  resetMatchSquad: (fixtureId) => run(axiosInstance.delete(`/team-admin/matches/${fixtureId}/squad`)),
};

export default teamAdminApi;
