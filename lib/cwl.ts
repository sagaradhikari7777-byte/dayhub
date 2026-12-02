// Clan War League data, saved into the CWL event as it comes in so it stays
// available after Supercell's API stops serving the season.

export type CwlAttack = {
  attackerTag: string;
  defenderTag: string;
  stars: number;
  destruction: number;
  duration: number | null;
  order: number;
};

export type CwlMember = {
  tag: string;
  name: string;
  townHallLevel: number | null;
  mapPosition: number;
  attack: CwlAttack | null;
};

export type CwlSide = {
  tag: string;
  name: string;
  badge: string | null;
  stars: number;
  destruction: number;
  attacks: number;
  // Only kept for wars our clan plays in.
  members: CwlMember[] | null;
};

export type CwlWar = {
  warTag: string;
  state: "preparation" | "inWar" | "warEnded";
  teamSize: number;
  hardMode?: boolean;
  startTime: string | null;
  endTime: string | null;
  clan: CwlSide;
  opponent: CwlSide;
};

export type CwlClan = {
  tag: string;
  name: string;
  level: number | null;
  badge: string | null;
  roster: { tag: string; name: string; townHallLevel: number | null }[];
};

export type CwlSnapshot = {
  season: string; // yyyy-mm
  state: "preparation" | "inWar" | "ended";
  clans: CwlClan[];
  // rounds[r] lists that round's wars; an empty list means not scheduled yet.
  rounds: CwlWar[][];
  // Each round's war tags, kept so the wars can still be loaded after the
  // game stops serving the league group. Missing on older snapshots.
  tags?: string[][];
};

export type CwlInfo = {
  season: string;
  snapshot: CwlSnapshot | null;
  syncedAt: string | null;
};

// --- Raw API shapes (only the fields used) ---

type RawBadges = { small?: string; medium?: string; large?: string };
type RawAttack = {
  attackerTag: string;
  defenderTag: string;
  stars: number;
  destructionPercentage: number;
  duration?: number;
  order: number;
};
type RawWarMember = {
  tag: string;
  name: string;
  townhallLevel?: number;
  mapPosition: number;
  attacks?: RawAttack[];
};
type RawWarClan = {
  tag: string;
  name: string;
  badgeUrls?: RawBadges;
  attacks?: number;
  stars?: number;
  destructionPercentage?: number;
  members?: RawWarMember[];
};
export type RawWar = {
  state: string;
  battleModifier?: string;
  teamSize?: number;
  startTime?: string;
  endTime?: string;
  clan: RawWarClan;
  opponent: RawWarClan;
};
export type RawLeagueGroup = {
  state: string;
  season: string;
  clans: {
    tag: string;
    name: string;
    clanLevel?: number;
    badgeUrls?: RawBadges;
    members?: { tag: string; name: string; townHallLevel?: number }[];
  }[];
  rounds: { warTags: string[] }[];
};

// Supercell times look like 20261019T205448.000Z.
export function apiTime(value: string | undefined) {
  if (!value) return null;
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/.exec(value);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : null;
}

function side(raw: RawWarClan, keepMembers: boolean): CwlSide {
  return {
    tag: raw.tag,
    name: raw.name,
    badge: raw.badgeUrls?.small ?? null,
    stars: raw.stars ?? 0,
    destruction: Math.round((raw.destructionPercentage ?? 0) * 10) / 10,
    attacks: raw.attacks ?? 0,
    members: keepMembers
      ? (raw.members ?? [])
          .map((m) => {
            const a = m.attacks?.[0];
            return {
              tag: m.tag,
              name: m.name,
              townHallLevel: m.townhallLevel ?? null,
              mapPosition: m.mapPosition,
              attack: a
                ? {
                    attackerTag: a.attackerTag,
                    defenderTag: a.defenderTag,
                    stars: a.stars,
                    destruction: a.destructionPercentage,
                    duration: a.duration ?? null,
                    order: a.order,
                  }
                : null,
            };
          })
          .sort((x, y) => x.mapPosition - y.mapPosition)
      : null,
  };
}

// Our clan always ends up on the `clan` side.
export function normalizeWar(
  warTag: string,
  raw: RawWar,
  ourTag: string,
): CwlWar {
  const ours = raw.opponent.tag === ourTag;
  const involved = ours || raw.clan.tag === ourTag;
  const [a, b] = ours ? [raw.opponent, raw.clan] : [raw.clan, raw.opponent];
  return {
    warTag,
    state:
      raw.state === "warEnded" || raw.state === "inWar"
        ? raw.state
        : "preparation",
    teamSize: raw.teamSize ?? 15,
    hardMode: raw.battleModifier === "hardMode",
    startTime: apiTime(raw.startTime),
    endTime: apiTime(raw.endTime),
    clan: side(a, involved),
    opponent: side(b, involved),
  };
}

export function normalizeGroup(
  raw: RawLeagueGroup,
  wars: Map<string, CwlWar>,
): CwlSnapshot {
  return {
    season: raw.season,
    state:
      raw.state === "ended"
        ? "ended"
        : raw.state === "inWar"
          ? "inWar"
          : "preparation",
    clans: raw.clans.map((c) => ({
      tag: c.tag,
      name: c.name,
      level: c.clanLevel ?? null,
      badge: c.badgeUrls?.small ?? null,
      roster: (c.members ?? []).map((m) => ({
        tag: m.tag,
        name: m.name,
        townHallLevel: m.townHallLevel ?? null,
      })),
    })),
    rounds: raw.rounds.map((r) =>
      r.warTags.flatMap((t) => {
        const war = wars.get(t);
        return war ? [war] : [];
      }),
    ),
    tags: raw.rounds.map((r) => r.warTags.filter(scheduled)),
  };
}

// "#0" stands for a war that hasn't been scheduled yet.
export const scheduled = (tag: string) => Boolean(tag) && tag !== "#0";

// The war tags of a saved season, round by round.
export function warTags(s: CwlSnapshot): string[][] {
  return s.tags ?? s.rounds.map((r) => r.map((w) => w.warTag));
}

// Wars of a saved season that may still change.
export function openWarTags(s: CwlSnapshot): string[] {
  const ended = new Set(
    s.rounds
      .flat()
      .filter((w) => w.state === "warEnded")
      .map((w) => w.warTag),
  );
  return warTags(s)
    .flat()
    .filter((t) => !ended.has(t));
}

// A saved season with freshly loaded wars put in. Used once the league group
// itself is gone from the API: the season is over when every war has ended.
export function withWars(s: CwlSnapshot, fresh: Map<string, CwlWar>) {
  const saved = new Map(s.rounds.flat().map((w) => [w.warTag, w]));
  const next: CwlSnapshot = {
    ...s,
    rounds: warTags(s).map((round) =>
      round.flatMap((t) => fresh.get(t) ?? saved.get(t) ?? []),
    ),
  };
  if (seasonFinal(next)) next.state = "ended";
  return next;
}

// When the season's last known war ends (or ended).
export function lastWarEnd(s: CwlSnapshot) {
  const ends = s.rounds
    .flat()
    .map((w) => (w.endTime ? Date.parse(w.endTime) : NaN))
    .filter((t) => !Number.isNaN(t));
  return ends.length ? Math.max(...ends) : null;
}

export function seasonLabel(season: string) {
  const [y, m] = season.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en", {
    month: "long",
    year: "numeric",
  });
}

// --- Views ---

export function warWinner(war: CwlWar): string | null {
  if (war.state === "preparation") return null;
  const { clan: a, opponent: b } = war;
  if (a.stars !== b.stars) return a.stars > b.stars ? a.tag : b.tag;
  if (a.destruction !== b.destruction)
    return a.destruction > b.destruction ? a.tag : b.tag;
  return null;
}

export type Standing = {
  clan: CwlClan;
  wins: number;
  losses: number;
  ties: number;
  stars: number; // includes the 10-star bonus per war won
  destruction: number; // sum of destruction %, the in-game tiebreaker
};

// League table as the game ranks it: stars (with +10 per win), then total
// destruction. Wars still in progress count with their current score.
export function standings(s: CwlSnapshot): Standing[] {
  const table = new Map<string, Standing>(
    s.clans.map((clan) => [
      clan.tag,
      { clan, wins: 0, losses: 0, ties: 0, stars: 0, destruction: 0 },
    ]),
  );
  for (const war of s.rounds.flat()) {
    if (war.state === "preparation") continue;
    const winner = war.state === "warEnded" ? warWinner(war) : null;
    for (const [me, them] of [
      [war.clan, war.opponent],
      [war.opponent, war.clan],
    ]) {
      const row = table.get(me.tag);
      if (!row) continue;
      row.stars += me.stars;
      row.destruction += me.destruction * war.teamSize;
      if (war.state !== "warEnded") continue;
      if (winner === me.tag) {
        row.wins++;
        row.stars += 10;
      } else if (winner === them.tag) row.losses++;
      else row.ties++;
    }
  }
  return [...table.values()].sort(
    (a, b) => b.stars - a.stars || b.destruction - a.destruction,
  );
}

export function ourWars(s: CwlSnapshot, ourTag: string) {
  return s.rounds.map(
    (round) => round.find((w) => w.clan.tag === ourTag) ?? null,
  );
}

export type CwlPlayer = {
  tag: string;
  name: string;
  townHallLevel: number | null;
  wars: number; // rounds in the lineup
  attacks: number;
  missed: number; // ended wars in the lineup without an attack
  stars: number;
  threeStars: number;
  destruction: number; // average per attack
  starsConceded: number; // best enemy attack on their base, summed over wars
  defenses: number; // wars in which their base was attacked
  fastestThree: number | null; // seconds of their quickest 3-star attack
  // Place in the star race. Players level on every rule share a place.
  rank: number;
  // The rule that put this player below the one above, null for the first
  // row and for shared places.
  decidedBy: "stars" | "defense" | "speed" | null;
};

// The star race order, in the clan's rules:
// 1. most stars, 2. fewest stars given up on defense, 3. fastest 3-star.
// Players level on all three share a place; the tag only keeps the list in
// the same order on every device.
function compareRecords(a: CwlPlayer, b: CwlPlayer) {
  return (
    b.stars - a.stars ||
    a.starsConceded - b.starsConceded ||
    (a.fastestThree ?? Infinity) - (b.fastestThree ?? Infinity) ||
    0
  );
}

export function playerRecords(s: CwlSnapshot, ourTag: string): CwlPlayer[] {
  const rows = new Map<string, CwlPlayer & { destructionSum: number }>();
  for (const war of ourWars(s, ourTag)) {
    if (!war || war.state === "preparation") continue;
    const conceded = new Map<string, number>();
    for (const m of war.opponent.members ?? [])
      if (m.attack)
        conceded.set(
          m.attack.defenderTag,
          Math.max(conceded.get(m.attack.defenderTag) ?? 0, m.attack.stars),
        );
    for (const m of war.clan.members ?? []) {
      let row = rows.get(m.tag);
      if (!row) {
        row = {
          tag: m.tag,
          name: m.name,
          townHallLevel: m.townHallLevel,
          wars: 0,
          attacks: 0,
          missed: 0,
          stars: 0,
          threeStars: 0,
          destruction: 0,
          destructionSum: 0,
          starsConceded: 0,
          defenses: 0,
          fastestThree: null,
          rank: 0,
          decidedBy: null,
        };
        rows.set(m.tag, row);
      }
      row.name = m.name;
      row.townHallLevel = m.townHallLevel ?? row.townHallLevel;
      row.wars++;
      if (conceded.has(m.tag)) {
        row.defenses++;
        row.starsConceded += conceded.get(m.tag)!;
      }
      if (m.attack) {
        row.attacks++;
        row.stars += m.attack.stars;
        row.destructionSum += m.attack.destruction;
        if (m.attack.stars === 3) {
          row.threeStars++;
          const t = m.attack.duration;
          if (t !== null && (row.fastestThree === null || t < row.fastestThree))
            row.fastestThree = t;
        }
      } else if (war.state === "warEnded") row.missed++;
    }
  }
  const sorted: CwlPlayer[] = [...rows.values()]
    .map(({ destructionSum, ...r }) => ({
      ...r,
      destruction: r.attacks
        ? Math.round((destructionSum / r.attacks) * 10) / 10
        : 0,
    }))
    .sort(
      (a, b) =>
        compareRecords(a, b) || (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0),
    );
  sorted.forEach((row, i) => {
    const above = sorted[i - 1];
    if (!above) {
      row.rank = 1;
      return;
    }
    if (compareRecords(above, row) === 0) {
      row.rank = above.rank;
      return;
    }
    row.rank = i + 1;
    row.decidedBy =
      above.stars !== row.stars
        ? "stars"
        : above.starsConceded !== row.starsConceded
          ? "defense"
          : "speed";
  });
  return sorted;
}

// True once every war of every round has ended: the standings can't change.
export function seasonFinal(s: CwlSnapshot) {
  if (s.state === "ended") return true;
  return (
    s.rounds.length > 0 &&
    s.rounds.every(
      (r) => r.length > 0 && r.every((w) => w.state === "warEnded"),
    )
  );
}

// Seasons come as "2026-11" from the admin form and may carry a day from the
// game ("2026-11-01"); they're the same season.
export const sameSeason = (a: string, b: string) =>
  a.slice(0, 7) === b.slice(0, 7);

export function placement(s: CwlSnapshot, ourTag: string) {
  const index = standings(s).findIndex((r) => r.clan.tag === ourTag);
  return index < 0 ? null : index + 1;
}

// The season's winner: most stars across every war. Ties go to the higher
// average destruction, then fewer missed attacks (playerRecords' order).
export function starLeader(s: CwlSnapshot, ourTag: string) {
  const [top] = playerRecords(s, ourTag);
  return top && top.stars > 0 ? top : null;
}

export const CWL_RANKING_RULE =
  "Prizes go to the top of the star race. Places are decided in this order: 1) most stars across the whole CWL, 2) fewest stars given up on defense (the best attack on your base in each war), 3) fastest 3-star attack. Players level on all three share the place.";

const CWL_PLAY_RULES = [
  CWL_RANKING_RULE,
  "Use your attack every war day you're in the lineup. A missed attack can cost your spot next season.",
  "Attack your mirror (the same map number) unless an admin tells you otherwise.",
  "Go for 3 stars. If that's unlikely, make sure of 2 stars.",
  "Don't have all your heroes upgrading during CWL week.",
  "Bonus medals go to players with the most stars and no missed attacks.",
  "Admins set the lineup each day. Their decisions are final.",
];

// A season the sync found already running: the lineup comes from the game.
export const DEFAULT_CWL_RULES = [
  "No sign-up needed. The lineup comes straight from the game.",
  ...CWL_PLAY_RULES,
];

// A season an admin set up ahead of time, open for sign-ups.
export const CWL_SIGNUP_RULES = [
  "Sign up here before CWL starts: pick your account and the war days you can play. The lineup is picked from the sign-ups.",
  ...CWL_PLAY_RULES,
];
