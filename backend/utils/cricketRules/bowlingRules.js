// Pure bowling-quota rules shared across scheduling, validation, and scoring.
//
// maxOversPerBowler: max overs any single bowler may bowl (NULL -> standard Math.ceil(totalOvers / 5)).
// maxBowlersAtMax:   max number of bowlers allowed to exceed (maxOversPerBowler - 1) overs
//                    (NULL -> unlimited bowlers may reach maxOversPerBowler).
//
// Example (association 5-over rule):
//   totalOvers = 5, maxOversPerBowler = 2, maxBowlersAtMax = 1
//   -> One bowler may bowl 2 overs; every other bowler may bowl at most 1 over (2-1-1-1, 4 bowlers total).

const { ScoringError } = require("../errors");

const toPositiveInt = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** Resolve raw DB/API values into concrete bowling quota limits. */
function resolveBowlingLimit({ totalOvers, maxOversPerBowler, maxBowlersAtMax } = {}) {
  const overs = Math.max(1, Number(totalOvers) || 5);
  const customMax = toPositiveInt(maxOversPerBowler);
  if (!customMax) {
    return {
      maxOversPerBowler: Math.ceil(overs / 5),
      maxBowlersAtMax: null,
      isCustom: false,
    };
  }
  const cap = Math.min(customMax, overs);
  const rawCount = toPositiveInt(maxBowlersAtMax);
  // A bowler cap of 1 leaves no "rest max (cap-1)" tier, so count only applies when cap > 1
  const count = cap > 1 && rawCount ? rawCount : null;
  return { maxOversPerBowler: cap, maxBowlersAtMax: count, isCustom: true };
}

/** Validate and normalize organizer input for saving a bowling limit. */
function cleanBowlingLimit({ totalOvers, maxOversPerBowler, maxBowlersAtMax } = {}) {
  const overs = totalOvers ? Math.max(1, Number(totalOvers)) : 50;
  if (maxOversPerBowler === null || maxOversPerBowler === undefined || maxOversPerBowler === "") {
    return { maxOversPerBowler: null, maxBowlersAtMax: null };
  }
  const cap = Number(maxOversPerBowler);
  if (!Number.isInteger(cap) || cap < 1 || cap > overs) {
    throw new ScoringError(`Max overs per bowler must be a whole number between 1 and ${overs}`, 400);
  }
  if (cap === 1 || maxBowlersAtMax === null || maxBowlersAtMax === undefined || maxBowlersAtMax === "") {
    return { maxOversPerBowler: cap, maxBowlersAtMax: null };
  }
  const count = Number(maxBowlersAtMax);
  if (!Number.isInteger(count) || count < 1 || count > 11) {
    throw new ScoringError("Number of bowlers allowed at max overs must be between 1 and 11", 400);
  }
  return { maxOversPerBowler: cap, maxBowlersAtMax: count };
}

/** Check whether a bowler is blocked from bowling the next over. Returns reason string or null. */
function checkBowlerEligibility({
  totalOvers,
  maxOversPerBowler,
  maxBowlersAtMax,
  bowlerLegalBalls = 0,
  otherBowlersBalls = [],
}) {
  const { maxOversPerBowler: cap, maxBowlersAtMax: limit } = resolveBowlingLimit({
    totalOvers,
    maxOversPerBowler,
    maxBowlersAtMax,
  });

  if (Number(bowlerLegalBalls) >= cap * 6) {
    return `This bowler has already bowled the maximum ${cap} over(s)`;
  }

  if (limit !== null && cap > 1 && Number(bowlerLegalBalls) >= (cap - 1) * 6) {
    const lowerBalls = (cap - 1) * 6;
    const countOverLower = (otherBowlersBalls || []).filter((b) => Number(b) > lowerBalls).length;
    if (countOverLower >= limit) {
      return `Only ${limit} bowler${limit > 1 ? "s" : ""} may bowl ${cap} overs (rest max ${cap - 1})`;
    }
  }

  return null;
}

module.exports = {
  resolveBowlingLimit,
  cleanBowlingLimit,
  checkBowlerEligibility,
};
