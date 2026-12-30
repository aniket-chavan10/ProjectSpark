// src/api/tournamentApi.js
import axiosInstance from "./axiosConfig";

const tournamentApi = {
  async getAllTentativeSchedules() {
    const res = await axiosInstance.get("/master/tournament/tentative-schedule");
    return res.data;
  },

  async createTentativeSchedule(payload) {
    const res = await axiosInstance.post("/master/tournament/tentative-schedule", payload);
    return res.data;
  },

   async getTournamentsByOrganizer() {
    try {
      const res = await axiosInstance.get("/tournament"); // GET /api/tournament
      return res.data;
    } catch (error) {
      console.error("Error fetching tournaments by organizer:", error);
      throw error;
    }
  },

   async createTournamentFromSchedule(payload) {
    try {
      const res = await axiosInstance.post("/tournament", payload, {
        headers: { "Content-Type": "multipart/form-data" }, 
      });
      return res.data;
    } catch (error) {
      console.error("Error creating tournament:", error);
      throw error;
    }
  },

   // Change the name, venue or banner of a tournament you host
   async updateTournament(tournamentId, data) {
    const config = data instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : undefined;
    const res = await axiosInstance.put(`/tournament/${tournamentId}`, data, config);
    return res.data;
  },

   // Tournament prizes & prize sponsors (editable anytime)
   async getTournamentPrizes(tournamentId) {
    const res = await axiosInstance.get(`/tournament/tournaments/${tournamentId}/prizes`);
    return res.data?.prizes || [];
  },

   async saveTournamentPrizes(tournamentId, prizes) {
    const res = await axiosInstance.put(`/tournament/tournaments/${tournamentId}/prizes`, { prizes });
    return res.data?.prizes || [];
  },

   async uploadPrizeSponsorPhoto(tournamentId, file) {
    const formData = new FormData();
    formData.append("photo", file);
    const res = await axiosInstance.post(
      `/tournament/tournaments/${tournamentId}/prizes/upload-photo`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return res.data?.path;
  },

   // Day-wise YouTube livestream links for a tournament
   async getTournamentStreams(tournamentId) {
    const res = await axiosInstance.get(`/tournament/tournaments/${tournamentId}/streams`);
    return res.data?.streams || [];
  },

   async saveTournamentStreams(tournamentId, streams) {
    const res = await axiosInstance.put(`/tournament/tournaments/${tournamentId}/streams`, { streams });
    return res.data?.streams || [];
  },

   // Organizer-decided tournament awards (after all matches finish)
   async getPendingAwards() {
    const res = await axiosInstance.get("/tournament/pending-awards");
    return res.data?.pending || [];
  },

   async getTournamentAwards(tournamentId) {
    const res = await axiosInstance.get(`/tournament/tournaments/${tournamentId}/awards`);
    return res.data;
  },

   async saveTournamentAwards(tournamentId, selections) {
    const res = await axiosInstance.put(`/tournament/tournaments/${tournamentId}/awards`, selections);
    return res.data;
  },

   // Per-match overs (before start) and bowling quota override (works for scheduled and live matches)
   async updateMatchBowlingLimit(tournamentId, fixtureId, { overs, maxOversPerBowler, maxBowlersAtMax }) {
    const payload = {
      maxOversPerBowler: maxOversPerBowler === "" ? null : maxOversPerBowler,
      maxBowlersAtMax: maxBowlersAtMax === "" ? null : maxBowlersAtMax,
    };
    if (overs !== undefined && overs !== null && overs !== "") {
      payload.overs = Number(overs);
    }
    const res = await axiosInstance.put(`/tournament/tournaments/${tournamentId}/matches/${fixtureId}/bowling-limit`, payload);
    return res.data;
  },

   async getOpenTournaments() {
    const token = localStorage.getItem("authToken");
    const response = await axiosInstance.get(`/admin/tournament/apply`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return response.data;
  },

   async applyForTournament({ tournament_id, team_id }) {
    try {
      const token = localStorage.getItem("authToken");
      const response = await axiosInstance.post(
        "/admin/tournament/apply",
        { tournament_id, team_id },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      return response.data;
    } catch (error) {
      // Propagate API or validation errors for UI display
      throw error.response?.data || { error: error.message };
    }
  },

async getAppliedTeams(tournamentId) {
  try {
    const token = localStorage.getItem("authToken");
    const res = await axiosInstance.get(
      `/tournament/tournaments/${tournamentId}/applied-teams`, // ✅ Dynamic ID
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return res.data;
  } catch (error) {
    console.error("Error fetching applied teams:", error);
    throw error.response?.data || { error: error.message };
  }
},
async assignTournamentGroups(tournamentId, assignments) {
  try {
    const res = await axiosInstance.post(
      `/tournament/tournaments/${tournamentId}/group`,
      { assignments }, // sending JSON payload
      {
        headers: { "Content-Type": "application/json" },
      }
    );
    return res.data; // contains message + result
  } catch (error) {
    console.error("Error assigning tournament groups:", error);
    throw error;
  }
},
async getGroupsWithTeams(tournamentId) {
  try {
    const token = localStorage.getItem("authToken"); // get auth token from localStorage
    const res = await axiosInstance.get(
      `/tournament/${tournamentId}/groups-with-teams`, // ✅ new backend route
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return res.data; // already in {group_name, teams[]} format
  } catch (error) {
    console.error("Error fetching groups with teams:", error);
    throw error.response?.data || { error: error.message };
  }
},
// ---- match scheduling (host) ----
  // Everything the schedule screen needs: days, groups, saved schedule, defaults
  async getSchedulePlan(tournamentId) {
    try {
      const res = await axiosInstance.get(`/tournament/tournaments/${tournamentId}/schedule-plan`);
      return res.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // Auto-fill: lay all matches out on the days
  async previewSchedule(tournamentId, body) {
    try {
      const res = await axiosInstance.post(`/tournament/tournaments/${tournamentId}/schedule/preview`, body);
      return res.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // Check a hand-edited schedule without saving it
  async checkSchedule(tournamentId, body, signal) {
    try {
      const res = await axiosInstance.post(`/tournament/tournaments/${tournamentId}/schedule/check`, body, { signal });
      return res.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  async saveSchedule(tournamentId, body) {
    try {
      const res = await axiosInstance.post(`/tournament/tournaments/${tournamentId}/schedule`, body);
      return res.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // 1st-4th place from the matches played so far
  async getStandings(tournamentId) {
    const res = await axiosInstance.get(`/tournament/tournaments/${tournamentId}/standings`);
    return res.data;
  },

  async getTournamentProgress(tournamentId) {
    try {
      const token = localStorage.getItem("authToken");
      const res = await axiosInstance.get(
        `/tournament/tournaments/${tournamentId}/progress`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return res.data.progress;
    } catch (error) {
      console.error("Error fetching progress:", error);
      throw error.response?.data || { error: error.message };
    }
  },

  async updateTournamentProgress(tournamentId, updates) {
    try {
      const token = localStorage.getItem("authToken");
      const res = await axiosInstance.post(
        `/tournament/tournaments/${tournamentId}/progress`,
        updates,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return res.data.progress;
    } catch (error) {
      console.error("Error updating progress:", error);
      throw error.response?.data || { error: error.message };
    }
  },
   async getScheduledMatches(tournamentId) {
    try {
      const token = localStorage.getItem("authToken");
      const res = await axiosInstance.get(
        `/tournament/tournaments/${tournamentId}/scheduled-matches`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      return res.data.matches; // array of matches
    } catch (error) {
      console.error("Error fetching scheduled matches:", error);
      throw error.response?.data || { error: error.message };
    }
  },

  // ---- a team backs out: the host puts another team in its place ----
  async getReplacementCandidates(tournamentId, q = "") {
    try {
      const res = await axiosInstance.get(`/tournament/tournaments/${tournamentId}/replacement-candidates`, { params: { q } });
      return res.data.items;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },
  async previewReplacement(tournamentId, teamId) {
    try {
      const res = await axiosInstance.get(`/tournament/tournaments/${tournamentId}/teams/${teamId}/replacement-preview`);
      return res.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },
  async replaceTeam(tournamentId, { outTeamId, inTeamId, reason }) {
    try {
      const res = await axiosInstance.post(`/tournament/tournaments/${tournamentId}/replace-team`, { outTeamId, inTeamId, reason });
      return res.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },
  async getReplacements(tournamentId) {
    try {
      const res = await axiosInstance.get(`/tournament/tournaments/${tournamentId}/replacements`);
      return res.data.items;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

};

export default tournamentApi;
