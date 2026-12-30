// Team & player achievements for the Team Admin Dashboard.
// Team achievements are strictly scoped to 4 badge types:
//   1. Best Team of the Month  (monthly_cards, category = 'best_team')
//   2. Title Won               (tournament_results, position 1 / 2 / 3 / 4)
//   3. First Win               (first completed match won in tournament_matches)
//   4. Top 4 Entry             (entering semi-final / third-place / final / top-4 finish)

const db = require("../dbconfigure");
const dateOnly = require("../utils/dateOnly");
const awardService = require("./awardService");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const monthLabel = (m, year, full = false) => {
  const name = (full ? MONTHS_FULL : MONTHS)[Number(m) - 1] || `M${m}`;
  return year ? `${name} ${year}` : name;
};

const POSITION_META = {
  1: { label: "1st Place", short: "1st", title: "Champion" },
  2: { label: "2nd Place", short: "2nd", title: "Runner-up" },
  3: { label: "3rd Place", short: "3rd", title: "Third Place" },
  4: { label: "4th Place", short: "4th", title: "Fourth Place" },
};

const MONTHLY_PLAYER_META = {
  best_batsman: { label: "Best Batsman of the Month", short: "Best Batsman" },
  best_bowler: { label: "Best Bowler of the Month", short: "Best Bowler" },
  best_allrounder: { label: "Best All-Rounder of the Month", short: "Best All-Rounder" },
  best_fielder: { label: "Best Fielder of the Month", short: "Best Fielder" },
};

const BOWLER_WICKETS = new Set(["bowled", "caught", "lbw", "stumped", "hit wicket"]);

const shortDateLabel = (iso) => {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  if (!y || !m || !d) return String(iso);
  return `${Number(d)} ${MONTHS[Number(m) - 1] || m} ${y}`;
};

const formatOvers = (balls) => {
  const n = Number(balls) || 0;
  return `${Math.floor(n / 6)}.${n % 6}`;
};

const REACH_LABELS = {
  4: "Champion",
  3: "Finalist",
  2: "3rd Place Match",
  1: "Semi-Finalist",
};

async function getTeamAchievements(teamId) {
  // 1. Best Team of the Month
  let bestTeamMonths = [];
  try {
    const [rows] = await db.query(
      `SELECT id, season_year, card_month, stat_line, note, created_at
       FROM monthly_cards
       WHERE team_id = ?
         AND category = 'best_team'
         AND card_status = 'published'
       ORDER BY season_year DESC, card_month DESC`,
      [teamId]
    );
    bestTeamMonths = rows.map((r) => ({
      id: Number(r.id),
      seasonYear: Number(r.season_year),
      month: Number(r.card_month),
      monthLabel: monthLabel(r.card_month, r.season_year),
      monthFull: monthLabel(r.card_month, r.season_year, true),
      statLine: r.stat_line || null,
      note: r.note || null,
    }));
  } catch {
    bestTeamMonths = [];
  }

  // 2. Title Won (1st / 2nd / 3rd / 4th prize finishes)
  const [titleRows] = await db.query(
    `SELECT tr.tournament_id, tr.position, tr.decided_by, tr.created_at,
            t.name AS tournament_name, t.venue, t.start_date, t.end_date
     FROM tournament_results tr
     JOIN tournaments t ON t.id = tr.tournament_id
     WHERE tr.team_id = ?
       AND tr.position IN (1, 2, 3, 4)
     ORDER BY tr.position ASC, COALESCE(t.end_date, t.start_date) DESC, tr.tournament_id DESC`,
    [teamId]
  );
  const titles = titleRows.map((r) => {
    const pos = Number(r.position);
    const meta = POSITION_META[pos] || { label: `${pos}th Place`, short: `${pos}th`, title: `${pos}th Place` };
    return {
      tournamentId: Number(r.tournament_id),
      tournamentName: r.tournament_name || `Tournament #${r.tournament_id}`,
      venue: r.venue || null,
      date: dateOnly(r.end_date || r.start_date || r.created_at),
      position: pos,
      positionLabel: meta.label,
      positionShort: meta.short,
      positionTitle: meta.title,
    };
  });
  const positionCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const t of titles) {
    if (positionCounts[t.position] !== undefined) positionCounts[t.position] += 1;
  }
  const bestPosition = titles.length > 0 ? Math.min(...titles.map((t) => t.position)) : null;

  // 3. First Win (earliest completed tournament match won)
  const [firstWinRows] = await db.query(
    `SELECT tm.id, tm.match_no, tm.tournament_id, tm.stage, tm.round_number,
            COALESCE(tm.match_date, t.start_date) AS played_date,
            t.name AS tournament_name,
            t.venue,
            CASE WHEN tm.team1_id = ? THEN t2.team_name ELSE t1.team_name END AS opponent_name,
            CASE WHEN tm.team1_id = ? THEN t2.id ELSE t1.id END AS opponent_id
     FROM tournament_matches tm
     JOIN tournaments t ON t.id = tm.tournament_id
     LEFT JOIN teams t1 ON t1.id = tm.team1_id
     LEFT JOIN teams t2 ON t2.id = tm.team2_id
     WHERE tm.status = 'completed'
       AND tm.winner_team_id = ?
     ORDER BY COALESCE(tm.match_date, t.start_date) ASC, tm.id ASC
     LIMIT 1`,
    [teamId, teamId, teamId]
  );
  const firstWin = firstWinRows[0]
    ? {
        fixtureId: Number(firstWinRows[0].id),
        matchNo: Number(firstWinRows[0].match_no),
        tournamentId: Number(firstWinRows[0].tournament_id),
        tournamentName: firstWinRows[0].tournament_name || `Tournament #${firstWinRows[0].tournament_id}`,
        venue: firstWinRows[0].venue || null,
        date: dateOnly(firstWinRows[0].played_date),
        stage: firstWinRows[0].stage || "group",
        opponentName: firstWinRows[0].opponent_name || "Opponent",
        opponentId: firstWinRows[0].opponent_id ? Number(firstWinRows[0].opponent_id) : null,
      }
    : null;

  // 4. Top 4 / Prize Pool Entry (semi-final, third-place, final, or recorded top-4 result)
  const [top4Rows] = await db.query(
    `SELECT t.id AS tournament_id,
            t.name AS tournament_name,
            t.venue,
            COALESCE(t.end_date, t.start_date) AS event_date,
            MAX(
              CASE
                WHEN tr.position = 1 THEN 4
                WHEN tr.position = 2 THEN 3
                WHEN tr.position = 3 THEN 2
                WHEN tr.position = 4 THEN 1
                WHEN tm.stage = 'final' THEN 3
                WHEN tm.stage = 'third_place' THEN 2
                WHEN tm.stage = 'semi' THEN 1
                ELSE 0
              END
            ) AS reach_rank,
            MIN(tr.position) AS final_position
     FROM tournaments t
     LEFT JOIN tournament_matches tm
       ON tm.tournament_id = t.id
       AND tm.stage IN ('semi', 'third_place', 'final')
       AND (tm.team1_id = ? OR tm.team2_id = ?)
     LEFT JOIN tournament_results tr
       ON tr.tournament_id = t.id
       AND tr.team_id = ?
       AND tr.position IN (1, 2, 3, 4)
     WHERE tm.id IS NOT NULL OR tr.team_id IS NOT NULL
     GROUP BY t.id, t.name, t.venue, t.end_date, t.start_date
     ORDER BY COALESCE(t.end_date, t.start_date) DESC, t.id DESC`,
    [teamId, teamId, teamId]
  );
  const top4Entries = top4Rows.map((r) => {
    const reachRank = Number(r.reach_rank) || 1;
    const finalPos = r.final_position ? Number(r.final_position) : null;
    return {
      tournamentId: Number(r.tournament_id),
      tournamentName: r.tournament_name || `Tournament #${r.tournament_id}`,
      venue: r.venue || null,
      date: dateOnly(r.event_date),
      reachLabel: finalPos ? POSITION_META[finalPos]?.label || REACH_LABELS[reachRank] : REACH_LABELS[reachRank] || "Top 4",
      finalPosition: finalPos,
    };
  });

  // Strictly these 4 team badges only
  return [
    {
      key: "best_team_month",
      title: "Best Team of the Month",
      subtitle: "Awarded to the association's top-performing team for a calendar month.",
      unlocked: bestTeamMonths.length > 0,
      count: bestTeamMonths.length,
      highlight: bestTeamMonths[0] ? bestTeamMonths[0].monthLabel : null,
      items: bestTeamMonths,
    },
    {
      key: "title_won",
      title: "Title Won",
      subtitle: "Finish in a prize position (1st, 2nd, 3rd or 4th) in a tournament.",
      unlocked: titles.length > 0,
      count: titles.length,
      bestPosition,
      positionCounts,
      highlight: bestPosition ? POSITION_META[bestPosition]?.label : null,
      items: titles,
    },
    {
      key: "first_win",
      title: "First Win",
      subtitle: "Win your team's very first official tournament match.",
      unlocked: Boolean(firstWin),
      count: firstWin ? 1 : 0,
      highlight: firstWin ? `vs ${firstWin.opponentName}` : null,
      items: firstWin ? [firstWin] : [],
    },
    {
      key: "top_four",
      title: "Top 4 Entry",
      subtitle: "Break into the prize pool round (semi-finals or better) of a tournament.",
      unlocked: top4Entries.length > 0,
      count: top4Entries.length,
      highlight: top4Entries[0] ? `${top4Entries.length} ${top4Entries.length === 1 ? "tournament" : "tournaments"}` : null,
      items: top4Entries,
    },
  ];
}

async function getPlayerAchievements(teamId) {
  const byPlayer = new Map();
  const ensurePlayer = (row) => {
    const pid = Number(row.player_id);
    if (!byPlayer.has(pid)) {
      byPlayer.set(pid, {
        playerId: pid,
        name: row.players_name || `Player #${pid}`,
        photo: row.profile_picture || null,
        playingRole: row.playing_role || null,
        jerseyNumber: row.jersey_number != null ? Number(row.jersey_number) : null,
        badges: [],
      });
    }
    return byPlayer.get(pid);
  };

  // Load current squad players so ball-by-ball streaks can look up player metadata cleanly
  const [rosterRows] = await db.query(
    `SELECT player_id, players_name, profile_picture, playing_role, jersey_number
     FROM players_core
     WHERE team_id = ?`,
    [teamId]
  );
  const rosterMap = new Map(rosterRows.map((r) => [Number(r.player_id), r]));

  // 1. Monthly Star badges (best batsman / bowler / all-rounder / fielder)
  try {
    const [monthlyRows] = await db.query(
      `SELECT mc.id, mc.season_year, mc.card_month, mc.category, mc.stat_line, mc.note,
              p.player_id, p.players_name, p.profile_picture, p.playing_role, p.jersey_number
       FROM monthly_cards mc
       JOIN players_core p ON p.player_id = mc.player_id
       WHERE p.team_id = ?
         AND mc.card_status = 'published'
         AND mc.category IN ('best_batsman', 'best_bowler', 'best_allrounder', 'best_fielder')
       ORDER BY mc.season_year DESC, mc.card_month DESC, mc.id DESC`,
      [teamId]
    );
    for (const r of monthlyRows) {
      const meta = MONTHLY_PLAYER_META[r.category] || { label: r.category, short: r.category };
      ensurePlayer(r).badges.push({
        id: `mc-${r.id}`,
        source: "monthly_star",
        category: r.category,
        label: meta.short,
        fullLabel: meta.label,
        period: monthLabel(r.card_month, r.season_year),
        seasonYear: Number(r.season_year),
        statLine: r.stat_line || null,
        note: r.note || null,
      });
    }
  } catch {
    // monthly_cards table unavailable on older DBs
  }

  // 2. Published season / tournament awards won by players of this team
  try {
    const [awardRows] = await db.query(
      `SELECT a.id, a.season_year, a.award_key, a.tournament_id, a.rank_no, a.value_text,
              t.name AS tournament_name,
              p.player_id, p.players_name, p.profile_picture, p.playing_role, p.jersey_number
       FROM awards a
       JOIN players_core p ON p.player_id = a.subject_id
       LEFT JOIN tournaments t ON t.id = a.tournament_id AND a.tournament_id > 0
       WHERE p.team_id = ?
         AND a.subject_type = 'player'
         AND a.status = 'published'
         AND (a.rank_no = 1 OR a.award_key = 'xi_of_season')
       ORDER BY a.season_year DESC, a.tournament_id ASC, a.id DESC`,
      [teamId]
    );
    for (const r of awardRows) {
      const label = (awardService.LABELS && awardService.LABELS[r.award_key]) || r.award_key;
      ensurePlayer(r).badges.push({
        id: `aw-${r.id}`,
        source: "season_award",
        category: r.award_key,
        label,
        fullLabel: r.tournament_name ? `${label} · ${r.tournament_name}` : label,
        period: r.tournament_name ? r.tournament_name : `Season ${r.season_year}`,
        seasonYear: Number(r.season_year),
        statLine: r.value_text || null,
        note: null,
      });
    }
  } catch {
    // awards table unavailable
  }

  // 3. In-match milestone badges from player_match_stats (50s, 100s, maiden, 3+ catches, 3W/5W)
  if (rosterMap.size > 0) {
    try {
      const [statRows] = await db.query(
        `SELECT pms.id, pms.match_id, pms.player_id, pms.season_year,
                pms.runs, pms.balls, pms.fours, pms.sixes, pms.not_out,
                pms.bowled_balls, pms.runs_conceded, pms.wickets, pms.maidens,
                pms.catches,
                m.date AS match_date,
                t.name AS tournament_name,
                CASE WHEN m.team1_id = ? THEN t2.team_name ELSE t1.team_name END AS opponent_name,
                p.players_name, p.profile_picture, p.playing_role, p.jersey_number
         FROM player_match_stats pms
         JOIN players_core p ON p.player_id = pms.player_id
         JOIN matches m ON m.match_id = pms.match_id
         JOIN tournaments t ON t.id = pms.tournament_id
         LEFT JOIN teams t1 ON t1.id = m.team1_id
         LEFT JOIN teams t2 ON t2.id = m.team2_id
         WHERE p.team_id = ?
           AND (
             pms.runs >= 50
             OR pms.maidens > 0
             OR pms.catches >= 3
             OR pms.wickets >= 3
           )
         ORDER BY m.date DESC, pms.id DESC`,
        [teamId, teamId]
      );

      for (const r of statRows) {
        const matchDate = dateOnly(r.match_date);
        const period = r.tournament_name || shortDateLabel(matchDate);
        const vs = r.opponent_name ? `vs ${r.opponent_name}` : "";
        const dateStr = matchDate ? shortDateLabel(matchDate) : "";

        if (Number(r.runs) >= 100) {
          ensurePlayer(r).badges.push({
            id: `ms-100-${r.id}`,
            source: "milestone",
            category: "century_runs",
            label: "100 Runs",
            fullLabel: "Century (100+ Runs)",
            period,
            seasonYear: Number(r.season_year),
            statLine: `${r.runs}${r.not_out ? "*" : ""} (${r.balls}b) · ${r.fours}×4, ${r.sixes}×6`,
            note: [vs, dateStr].filter(Boolean).join(" · ") || null,
          });
        }
        if (Number(r.runs) >= 50) {
          ensurePlayer(r).badges.push({
            id: `ms-50-${r.id}`,
            source: "milestone",
            category: "fifty_runs",
            label: "50 Runs",
            fullLabel: "Half-Century (50+ Runs)",
            period,
            seasonYear: Number(r.season_year),
            statLine: `${r.runs}${r.not_out ? "*" : ""} (${r.balls}b) · ${r.fours}×4, ${r.sixes}×6`,
            note: [vs, dateStr].filter(Boolean).join(" · ") || null,
          });
        }
        if (Number(r.maidens) > 0) {
          const maidens = Number(r.maidens);
          ensurePlayer(r).badges.push({
            id: `ms-mdn-${r.id}`,
            source: "milestone",
            category: "maiden_over",
            label: "Maiden Over",
            fullLabel: maidens > 1 ? `${maidens} Maiden Overs` : "Maiden Over",
            period,
            seasonYear: Number(r.season_year),
            statLine: `${maidens} ${maidens === 1 ? "maiden" : "maidens"} · ${formatOvers(r.bowled_balls)}-${r.maidens}-${r.runs_conceded}-${r.wickets}`,
            note: [vs, dateStr].filter(Boolean).join(" · ") || null,
          });
        }
        if (Number(r.wickets) >= 5) {
          ensurePlayer(r).badges.push({
            id: `ms-5w-${r.id}`,
            source: "milestone",
            category: "five_wickets",
            label: "5-Wicket Haul",
            fullLabel: "Five-Wicket Haul (5+ Wkts)",
            period,
            seasonYear: Number(r.season_year),
            statLine: `${r.wickets}/${r.runs_conceded} (${formatOvers(r.bowled_balls)} ov)`,
            note: [vs, dateStr].filter(Boolean).join(" · ") || null,
          });
        } else if (Number(r.wickets) >= 3) {
          ensurePlayer(r).badges.push({
            id: `ms-3w-${r.id}`,
            source: "milestone",
            category: "three_wickets",
            label: "3-Wicket Haul",
            fullLabel: "Three-Wicket Haul (3+ Wkts)",
            period,
            seasonYear: Number(r.season_year),
            statLine: `${r.wickets}/${r.runs_conceded} (${formatOvers(r.bowled_balls)} ov)`,
            note: [vs, dateStr].filter(Boolean).join(" · ") || null,
          });
        }
        if (Number(r.catches) >= 3) {
          ensurePlayer(r).badges.push({
            id: `ms-3c-${r.id}`,
            source: "milestone",
            category: "three_catches",
            label: "3+ Catches",
            fullLabel: `${r.catches} Catches in a Match`,
            period,
            seasonYear: Number(r.season_year),
            statLine: `${r.catches} catches in one match`,
            note: [vs, dateStr].filter(Boolean).join(" · ") || null,
          });
        }
      }
    } catch {
      // player_match_stats unavailable
    }

    // 4. Player of the Match awards from matches table
    try {
      const [potmRows] = await db.query(
        `SELECT m.match_id, m.match_no, m.date AS match_date, m.result,
                t.name AS tournament_name,
                CASE WHEN m.team1_id = ? THEN t2.team_name ELSE t1.team_name END AS opponent_name,
                p.player_id, p.players_name, p.profile_picture, p.playing_role, p.jersey_number
         FROM matches m
         JOIN players_core p ON p.player_id = m.player_of_match_id
         JOIN tournaments t ON t.id = m.tournament_id
         LEFT JOIN teams t1 ON t1.id = m.team1_id
         LEFT JOIN teams t2 ON t2.id = m.team2_id
         WHERE p.team_id = ?
           AND m.status = 'completed'
         ORDER BY m.date DESC, m.match_id DESC`,
        [teamId, teamId]
      );
      for (const r of potmRows) {
        const matchDate = dateOnly(r.match_date);
        ensurePlayer(r).badges.push({
          id: `ms-potm-${r.match_id}`,
          source: "milestone",
          category: "player_of_match",
          label: "Player of the Match",
          fullLabel: "Player of the Match",
          period: r.tournament_name || shortDateLabel(matchDate),
          seasonYear: matchDate ? Number(String(matchDate).slice(0, 4)) : null,
          statLine: r.opponent_name ? `vs ${r.opponent_name} · Match #${r.match_no || r.match_id}` : `Match #${r.match_no || r.match_id}`,
          note: r.result || (matchDate ? shortDateLabel(matchDate) : null),
        });
      }
    } catch {
      // matches table unavailable
    }

    // 5. Ball-by-ball streaks: 3 Sixes in a Row & Hat-Trick of Wickets
    try {
      const [ballRows] = await db.query(
        `SELECT b.ball_id, b.inning_id, b.over_number, b.ball_number,
                b.batsman_id, b.bowler_id, b.runs_scored, b.is_wicket, b.wicket_type,
                b.extra_type, b.nb_runs_type, b.legal_delivery, b.ball_outcome,
                i.match_id, m.match_no, m.date AS match_date,
                t.name AS tournament_name,
                CASE WHEN m.team1_id = ? THEN t2.team_name ELSE t1.team_name END AS opponent_name
         FROM balls b
         JOIN innings i ON i.inning_id = b.inning_id
         JOIN matches m ON m.match_id = i.match_id
         JOIN tournaments t ON t.id = m.tournament_id
         LEFT JOIN teams t1 ON t1.id = m.team1_id
         LEFT JOIN teams t2 ON t2.id = m.team2_id
         WHERE b.is_active = 1
           AND COALESCE(b.ball_outcome, '') <> 'retired'
           AND COALESCE(b.is_retired_hurt, 0) = 0
           AND m.status = 'completed'
           AND COALESCE(m.is_super_over, 0) = 0
           AND (
             b.batsman_id IN (SELECT player_id FROM players_core WHERE team_id = ?)
             OR b.bowler_id IN (SELECT player_id FROM players_core WHERE team_id = ?)
           )
         ORDER BY b.inning_id ASC, b.over_number ASC, b.ball_number ASC, b.ball_id ASC`,
        [teamId, teamId, teamId]
      );

      const batStreaks = new Map(); // key: inning:player -> { cur, max, meta }
      const bowlStreaks = new Map(); // key: inning:player -> { cur, max, meta }

      for (const b of ballRows) {
        const matchDate = dateOnly(b.match_date);
        const meta = {
          matchId: Number(b.match_id),
          matchNo: b.match_no ? Number(b.match_no) : null,
          inningId: Number(b.inning_id),
          date: matchDate,
          tournamentName: b.tournament_name || "",
          opponentName: b.opponent_name || "",
        };

        // Batting: 3+ consecutive sixes off the bat (wides skipped)
        const batId = Number(b.batsman_id);
        if (rosterMap.has(batId) && b.extra_type !== "wide") {
          const isBatSix =
            Number(b.runs_scored) === 6 &&
            b.extra_type !== "bye" &&
            b.extra_type !== "leg-bye" &&
            b.nb_runs_type !== "bye" &&
            b.nb_runs_type !== "leg-bye";
          const key = `${b.inning_id}:${batId}`;
          const state = batStreaks.get(key) || { playerId: batId, cur: 0, max: 0, count3: 0, meta };
          if (isBatSix) {
            state.cur += 1;
            if (state.cur > state.max) state.max = state.cur;
            if (state.cur === 3) state.count3 += 1;
          } else {
            state.cur = 0;
          }
          batStreaks.set(key, state);
        }

        // Bowling: 3+ consecutive bowler wickets on legal deliveries
        const bowlId = Number(b.bowler_id);
        if (rosterMap.has(bowlId)) {
          const isBowlerWicket = Number(b.is_wicket) === 1 && BOWLER_WICKETS.has(b.wicket_type);
          const isLegal = Number(b.legal_delivery) === 1;
          const key = `${b.inning_id}:${bowlId}`;
          const state = bowlStreaks.get(key) || { playerId: bowlId, cur: 0, max: 0, count3: 0, meta };
          if (isBowlerWicket) {
            state.cur += 1;
            if (state.cur > state.max) state.max = state.cur;
            if (state.cur === 3) state.count3 += 1;
          } else if (isLegal) {
            state.cur = 0;
          }
          bowlStreaks.set(key, state);
        }
      }

      for (const s of batStreaks.values()) {
        if (s.max >= 3) {
          const p = rosterMap.get(s.playerId);
          const dateStr = s.meta.date ? shortDateLabel(s.meta.date) : "";
          const vs = s.meta.opponentName ? `vs ${s.meta.opponentName}` : "";
          ensurePlayer(p).badges.push({
            id: `ms-6row-${s.meta.inningId}-${s.playerId}`,
            source: "milestone",
            category: "three_sixes_row",
            label: "3 Sixes in a Row",
            fullLabel: `${s.max} Sixes in a Row`,
            period: s.meta.tournamentName || dateStr,
            seasonYear: s.meta.date ? Number(String(s.meta.date).slice(0, 4)) : null,
            statLine: `${s.max} consecutive sixes${s.count3 > 1 ? ` (${s.count3}× hat-trick of 6s)` : ""}`,
            note: [vs, dateStr].filter(Boolean).join(" · ") || null,
          });
        }
      }

      for (const s of bowlStreaks.values()) {
        if (s.max >= 3) {
          const p = rosterMap.get(s.playerId);
          const dateStr = s.meta.date ? shortDateLabel(s.meta.date) : "";
          const vs = s.meta.opponentName ? `vs ${s.meta.opponentName}` : "";
          ensurePlayer(p).badges.push({
            id: `ms-ht-${s.meta.inningId}-${s.playerId}`,
            source: "milestone",
            category: "hat_trick",
            label: "Hat-Trick",
            fullLabel: s.max >= 4 ? `Double/Mega Hat-Trick (${s.max} in a row)` : "Wicket Hat-Trick",
            period: s.meta.tournamentName || dateStr,
            seasonYear: s.meta.date ? Number(String(s.meta.date).slice(0, 4)) : null,
            statLine: `${s.max} wickets in consecutive balls`,
            note: [vs, dateStr].filter(Boolean).join(" · ") || null,
          });
        }
      }
    } catch {
      // balls table query skipped on error
    }
  }

  const players = [...byPlayer.values()].sort(
    (a, b) => b.badges.length - a.badges.length || a.name.localeCompare(b.name)
  );
  const totalBadges = players.reduce((sum, p) => sum + p.badges.length, 0);

  return {
    totalBadges,
    playersCount: players.length,
    players,
  };
}

async function forTeam(teamId) {
  const [[team]] = await db.query(
    `SELECT id, team_name, logo FROM teams WHERE id = ? LIMIT 1`,
    [teamId]
  );
  if (!team) return null;

  const [rawTeamBadges, rawPlayerAchievements, revoked] = await Promise.all([
    getTeamAchievements(teamId),
    getPlayerAchievements(teamId),
    getRevokedSet(),
  ]);

  const teamBadges = rawTeamBadges.map((b) =>
    revoked.team.has(`${Number(teamId)}:${b.key}`) ? { ...b, unlocked: false, count: 0, highlight: null, items: [], revoked: true } : b
  );
  const filteredPlayers = (rawPlayerAchievements.players || [])
    .map((p) => ({
      ...p,
      badges: (p.badges || []).filter((b) => !revoked.player.has(`${Number(p.playerId)}:${b.key}`)),
    }))
    .filter((p) => p.badges.length > 0);
  const playerAchievements = {
    totalBadges: filteredPlayers.reduce((sum, p) => sum + p.badges.length, 0),
    playersCount: filteredPlayers.length,
    players: filteredPlayers,
  };

  const unlockedTeamCount = teamBadges.filter((b) => b.unlocked).length;

  return {
    team: { id: Number(team.id), name: team.team_name, logo: team.logo || null },
    teamSummary: {
      unlocked: unlockedTeamCount,
      total: teamBadges.length,
    },
    teamBadges,
    playerAchievements,
  };
}

let revokedTableReady = false;
async function ensureRevokedTable() {
  if (revokedTableReady) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS revoked_badges (
      id INT AUTO_INCREMENT PRIMARY KEY,
      subject_type ENUM('team', 'player') NOT NULL,
      subject_id INT NOT NULL,
      badge_key VARCHAR(64) NOT NULL,
      reason VARCHAR(255) DEFAULT NULL,
      revoked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_revoked_badge (subject_type, subject_id, badge_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  revokedTableReady = true;
}

async function getRevokedSet() {
  const team = new Set();
  const player = new Set();
  const byTeam = new Map();
  const byPlayer = new Map();
  try {
    await ensureRevokedTable();
    const [rows] = await db.query(
      `SELECT subject_type, subject_id, badge_key, reason, revoked_at FROM revoked_badges`
    );
    for (const r of rows) {
      const k = `${Number(r.subject_id)}:${r.badge_key}`;
      const info = { key: r.badge_key, reason: r.reason || null, revokedAt: r.revoked_at || null };
      if (r.subject_type === "team") {
        team.add(k);
        if (!byTeam.has(Number(r.subject_id))) byTeam.set(Number(r.subject_id), []);
        byTeam.get(Number(r.subject_id)).push(info);
      } else {
        player.add(k);
        if (!byPlayer.has(Number(r.subject_id))) byPlayer.set(Number(r.subject_id), []);
        byPlayer.get(Number(r.subject_id)).push(info);
      }
    }
  } catch {}
  return { team, player, byTeam, byPlayer };
}

async function revokeBadge({ subjectType, subjectId, badgeKey, reason }) {
  const type = subjectType === "team" ? "team" : subjectType === "player" ? "player" : null;
  const sid = Number(subjectId);
  const key = String(badgeKey || "").trim().slice(0, 64);
  if (!type || !Number.isInteger(sid) || sid < 1 || !key) {
    const err = new Error("Choose a valid team or player badge to take down");
    err.status = 400;
    throw err;
  }
  const cleanReason = reason ? String(reason).trim().slice(0, 255) : null;
  await ensureRevokedTable();
  await db.query(
    `INSERT INTO revoked_badges (subject_type, subject_id, badge_key, reason, revoked_at)
     VALUES (?, ?, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE reason = VALUES(reason), revoked_at = NOW()`,
    [type, sid, key, cleanReason]
  );
  clearSummaryCache();
  return { ok: true, subjectType: type, subjectId: sid, badgeKey: key, reason: cleanReason };
}

async function restoreBadge({ subjectType, subjectId, badgeKey }) {
  const type = subjectType === "team" ? "team" : subjectType === "player" ? "player" : null;
  const sid = Number(subjectId);
  const key = String(badgeKey || "").trim().slice(0, 64);
  if (!type || !Number.isInteger(sid) || sid < 1 || !key) {
    const err = new Error("Choose a valid badge to restore");
    err.status = 400;
    throw err;
  }
  await ensureRevokedTable();
  await db.query(
    `DELETE FROM revoked_badges WHERE subject_type = ? AND subject_id = ? AND badge_key = ?`,
    [type, sid, key]
  );
  clearSummaryCache();
  return { ok: true, subjectType: type, subjectId: sid, badgeKey: key };
}

let summaryCache = { data: null, at: 0 };
const SUMMARY_TTL_MS = 60_000;

/**
 * Lightweight cached summary of unlocked badges for ALL teams & players across the association.
 * Powers compact badge strips on public pages (Players, Teams, Rankings, Scorecard) and Admin My Players.
 */
async function publicSummary() {
  const now = Date.now();
  if (summaryCache.data && now - summaryCache.at < SUMMARY_TTL_MS) {
    return summaryCache.data;
  }

  const teamsMap = new Map(); // teamId -> Map(badgeKey -> entry)
  const addTeamBadge = (teamId, key, label, detail, extra = {}) => {
    const tid = Number(teamId);
    if (!tid) return;
    if (!teamsMap.has(tid)) teamsMap.set(tid, new Map());
    const bag = teamsMap.get(tid);
    const existing = bag.get(key);
    if (existing) {
      existing.count += 1;
      if (extra.bestPosition != null) {
        existing.bestPosition =
          existing.bestPosition == null ? extra.bestPosition : Math.min(existing.bestPosition, extra.bestPosition);
      }
      if (!existing.detail && detail) existing.detail = detail;
    } else {
      bag.set(key, { key, label, count: 1, detail: detail || null, ...extra });
    }
  };

  const playersMap = new Map(); // playerId -> Map(badgeKey -> entry)
  const addPlayerBadge = (playerId, key, label, source, detail) => {
    const pid = Number(playerId);
    if (!pid) return;
    if (!playersMap.has(pid)) playersMap.set(pid, new Map());
    const bag = playersMap.get(pid);
    const existing = bag.get(key);
    if (existing) {
      existing.count += 1;
      if (!existing.detail && detail) existing.detail = detail;
    } else {
      bag.set(key, { key, label, source, count: 1, detail: detail || null });
    }
  };

  // --- TEAM BADGES (strictly the 4 team badges) ---
  // 1. Best Team of the Month
  try {
    const [rows] = await db.query(
      `SELECT team_id, season_year, card_month
       FROM monthly_cards
       WHERE category = 'best_team' AND card_status = 'published' AND team_id IS NOT NULL
       ORDER BY season_year DESC, card_month DESC`
    );
    for (const r of rows) {
      addTeamBadge(r.team_id, "best_team_month", "Best Team of the Month", monthLabel(r.card_month, r.season_year));
    }
  } catch {}

  // 2. Title Won (1st / 2nd / 3rd / 4th)
  try {
    const [rows] = await db.query(
      `SELECT tr.team_id, tr.position, t.name AS tournament_name
       FROM tournament_results tr
       JOIN tournaments t ON t.id = tr.tournament_id
       WHERE tr.position IN (1, 2, 3, 4)
       ORDER BY tr.position ASC, tr.tournament_id DESC`
    );
    for (const r of rows) {
      const pos = Number(r.position);
      const posText = POSITION_META[pos]?.label || `${pos}th Place`;
      addTeamBadge(r.team_id, "title_won", "Title Won", `${posText} · ${r.tournament_name || ""}`.trim(), {
        bestPosition: pos,
      });
    }
  } catch {}

  // 3. First Win
  try {
    const [rows] = await db.query(
      `SELECT winner_team_id AS team_id, MIN(id) AS first_id
       FROM tournament_matches
       WHERE status = 'completed' AND winner_team_id IS NOT NULL
       GROUP BY winner_team_id`
    );
    for (const r of rows) {
      addTeamBadge(r.team_id, "first_win", "First Win", "First match victory");
    }
  } catch {}

  // 4. Top 4 Entry
  try {
    const [rows] = await db.query(
      `SELECT DISTINCT team_id, tournament_id FROM (
         SELECT team1_id AS team_id, tournament_id
         FROM tournament_matches
         WHERE stage IN ('semi', 'third_place', 'final') AND team1_id IS NOT NULL
         UNION
         SELECT team2_id AS team_id, tournament_id
         FROM tournament_matches
         WHERE stage IN ('semi', 'third_place', 'final') AND team2_id IS NOT NULL
         UNION
         SELECT team_id, tournament_id
         FROM tournament_results
         WHERE position IN (1, 2, 3, 4)
       ) top4`
    );
    for (const r of rows) {
      addTeamBadge(r.team_id, "top_four", "Top 4 Entry", "Prize pool stage reached");
    }
  } catch {}

  // --- PLAYER BADGES ---
  // 1. Monthly Stars
  try {
    const [rows] = await db.query(
      `SELECT player_id, category, season_year, card_month
       FROM monthly_cards
       WHERE card_status = 'published'
         AND player_id IS NOT NULL
         AND category IN ('best_batsman', 'best_bowler', 'best_allrounder', 'best_fielder')
       ORDER BY season_year DESC, card_month DESC`
    );
    for (const r of rows) {
      const meta = MONTHLY_PLAYER_META[r.category] || { short: r.category };
      addPlayerBadge(r.player_id, r.category, meta.short, "monthly_star", monthLabel(r.card_month, r.season_year));
    }
  } catch {}

  // 2. Published Season / Tournament Awards
  try {
    const [rows] = await db.query(
      `SELECT subject_id AS player_id, award_key, season_year
       FROM awards
       WHERE subject_type = 'player'
         AND status = 'published'
         AND (rank_no = 1 OR award_key = 'xi_of_season')
       ORDER BY season_year DESC`
    );
    for (const r of rows) {
      const label = (awardService.LABELS && awardService.LABELS[r.award_key]) || r.award_key;
      addPlayerBadge(r.player_id, r.award_key, label, "season_award", `Season ${r.season_year}`);
    }
  } catch {}

  // 3. In-match stats milestones (50, 100, maiden, 3W/5W, 3+ catches)
  try {
    const [rows] = await db.query(
      `SELECT player_id, runs, maidens, wickets, catches, season_year
       FROM player_match_stats
       WHERE runs >= 50 OR maidens > 0 OR wickets >= 3 OR catches >= 3`
    );
    for (const r of rows) {
      if (Number(r.runs) >= 100) addPlayerBadge(r.player_id, "century_runs", "100 Runs", "milestone", `${r.runs} runs`);
      if (Number(r.runs) >= 50) addPlayerBadge(r.player_id, "fifty_runs", "50 Runs", "milestone", `${r.runs} runs`);
      if (Number(r.maidens) > 0) addPlayerBadge(r.player_id, "maiden_over", "Maiden Over", "milestone", "0 runs conceded over");
      if (Number(r.wickets) >= 5) addPlayerBadge(r.player_id, "five_wickets", "5-Wicket Haul", "milestone", `${r.wickets} wickets`);
      else if (Number(r.wickets) >= 3) addPlayerBadge(r.player_id, "three_wickets", "3-Wicket Haul", "milestone", `${r.wickets} wickets`);
      if (Number(r.catches) >= 3) addPlayerBadge(r.player_id, "three_catches", "3+ Catches", "milestone", `${r.catches} catches`);
    }
  } catch {}

  // 4. Player of the Match
  try {
    const [rows] = await db.query(
      `SELECT player_of_match_id AS player_id
       FROM matches
       WHERE status = 'completed' AND player_of_match_id IS NOT NULL`
    );
    for (const r of rows) {
      addPlayerBadge(r.player_id, "player_of_match", "Player of the Match", "milestone", "Match MVP");
    }
  } catch {}

  // 5. Ball-by-ball streaks (3 Sixes in a Row & Hat-Trick)
  try {
    const [ballRows] = await db.query(
      `SELECT b.inning_id, b.batsman_id, b.bowler_id, b.runs_scored,
              b.is_wicket, b.wicket_type, b.extra_type, b.nb_runs_type, b.legal_delivery
       FROM balls b
       JOIN innings i ON i.inning_id = b.inning_id
       JOIN matches m ON m.match_id = i.match_id
       WHERE b.is_active = 1
         AND COALESCE(b.ball_outcome, '') <> 'retired'
         AND COALESCE(b.is_retired_hurt, 0) = 0
         AND m.status = 'completed'
         AND COALESCE(m.is_super_over, 0) = 0
       ORDER BY b.inning_id ASC, b.over_number ASC, b.ball_number ASC, b.ball_id ASC`
    );
    const batCur = new Map();
    const batAwarded = new Set();
    const bowlCur = new Map();
    const bowlAwarded = new Set();

    for (const b of ballRows) {
      if (b.extra_type !== "wide") {
        const key = `${b.inning_id}:${b.batsman_id}`;
        const isSix =
          Number(b.runs_scored) === 6 &&
          b.extra_type !== "bye" &&
          b.extra_type !== "leg-bye" &&
          b.nb_runs_type !== "bye" &&
          b.nb_runs_type !== "leg-bye";
        if (isSix) {
          const n = (batCur.get(key) || 0) + 1;
          batCur.set(key, n);
          if (n === 3 && !batAwarded.has(key)) {
            batAwarded.add(key);
            addPlayerBadge(b.batsman_id, "three_sixes_row", "3 Sixes in a Row", "milestone", "3+ consecutive sixes");
          }
        } else {
          batCur.set(key, 0);
        }
      }

      const bKey = `${b.inning_id}:${b.bowler_id}`;
      const isWkt = Number(b.is_wicket) === 1 && BOWLER_WICKETS.has(b.wicket_type);
      if (isWkt) {
        const n = (bowlCur.get(bKey) || 0) + 1;
        bowlCur.set(bKey, n);
        if (n === 3 && !bowlAwarded.has(bKey)) {
          bowlAwarded.add(bKey);
          addPlayerBadge(b.bowler_id, "hat_trick", "Hat-Trick", "milestone", "3 wickets in 3 legal balls");
        }
      } else if (Number(b.legal_delivery) === 1) {
        bowlCur.set(bKey, 0);
      }
    }
  } catch {}

  const revoked = await getRevokedSet();

  const TEAM_ORDER = { best_team_month: 1, title_won: 2, first_win: 3, top_four: 4 };
  const teams = {};
  for (const [tid, bag] of teamsMap.entries()) {
    const list = [...bag.values()]
      .filter((b) => !revoked.team.has(`${tid}:${b.key}`))
      .sort((a, b) => (TEAM_ORDER[a.key] || 99) - (TEAM_ORDER[b.key] || 99));
    if (list.length) teams[tid] = list;
  }

  const SRC_TIER = { season_award: 1, monthly_star: 2, milestone: 3 };
  const potmRank = (count) => (count >= 10 ? "royal" : count >= 6 ? "gold" : count >= 3 ? "silver" : "bronze");

  const players = {};
  for (const [pid, bag] of playersMap.entries()) {
    const list = [...bag.values()]
      .filter((b) => !revoked.player.has(`${pid}:${b.key}`))
      .map((b) => ({
        ...b,
        tier: SRC_TIER[b.source] || 3,
        ...(b.key === "player_of_match" ? { rank: potmRank(b.count) } : {}),
      }))
      .sort((a, b) => a.tier - b.tier || b.count - a.count);
    if (list.length) players[pid] = list;
  }

  const data = { teams, players };
  summaryCache = { data, at: now };
  return data;
}

function clearSummaryCache() {
  summaryCache = { data: null, at: 0 };
}

module.exports = {
  forTeam,
  publicSummary,
  clearSummaryCache,
  getRevokedSet,
  revokeBadge,
  restoreBadge,
};
