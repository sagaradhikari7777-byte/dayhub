"use client";

import {
  BadgeCheck,
  Clock,
  Crown,
  Gift,
  Lock,
  ScrollText,
  Shield,
  Swords,
  Trash2,
} from "lucide-react";
import { useMemo } from "react";
import {
  ourWars,
  placement,
  playerRecords,
  seasonFinal,
  standings,
  warWinner,
  type CwlMember,
  type CwlSnapshot,
  type CwlWar,
} from "@/lib/cwl";
import type { Player, Tournament } from "@/lib/types";
import { formatTime } from "./api";
import { TownHall } from "./register";

export type CwlTab = "overview" | "rounds" | "players" | "rules";

export function CwlView({
  event,
  clanTag,
  tab,
  isAdmin,
  remove,
}: {
  event: Tournament;
  clanTag: string;
  tab: CwlTab;
  isAdmin: boolean;
  remove: (tag: string) => void;
}) {
  const snapshot = event.cwl?.snapshot ?? null;
  if (tab === "rules") return <EventRules rules={event.rules} />;
  if (!snapshot)
    return tab === "players" ? (
      <SignUps event={event} isAdmin={isAdmin} remove={remove} />
    ) : (
      <div className="stack">
        <section className="panel notice">
          <h2>Waiting for CWL to start</h2>
          <p className="muted">
            {event.registrationOpen
              ? "Sign up with your account and the war days you can play. The lineup is picked from the sign-ups. "
              : "No sign-up needed. "}
            When the season starts, the star race, league table, every war and
            every attack appear here automatically.
          </p>
        </section>
        <Prizes event={event} />
        {event.players.length > 0 && (
          <a className="link small" href={`#event/${event.id}/players`}>
            See who has signed up ({event.players.length}) →
          </a>
        )}
      </div>
    );
  if (tab === "rounds") return <Rounds snapshot={snapshot} clanTag={clanTag} />;
  if (tab === "players")
    return (
      <CwlPlayers
        snapshot={snapshot}
        clanTag={clanTag}
        prizes={event.prizes ?? []}
      />
    );
  return (
    <Overview
      event={event}
      snapshot={snapshot}
      clanTag={clanTag}
      syncedAt={event.cwl?.syncedAt ?? null}
    />
  );
}

function ordinal(n: number) {
  const ends = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (ends[(v - 20) % 10] ?? ends[v] ?? ends[0]);
}

// The prize for each place, with who holds it once the star race has begun.
function Prizes({
  event,
  snapshot,
  clanTag,
}: {
  event: Tournament;
  snapshot?: CwlSnapshot;
  clanTag?: string;
}) {
  const prizes = event.prizes ?? [];
  const rows = useMemo(
    () =>
      snapshot && clanTag
        ? playerRecords(snapshot, clanTag).filter((r) => r.stars > 0)
        : [],
    [snapshot, clanTag],
  );
  if (!prizes.length) return null;
  const final = snapshot ? seasonFinal(snapshot) : false;
  return (
    <section className="panel prize-table">
      <div className="row-between">
        <h2 className="display">
          <Gift size={20} /> Prizes
        </h2>
        {event.prize && <span className="chip gold">{event.prize}</span>}
      </div>
      <ol>
        {prizes.map((prize, i) => (
          <li key={i} className={i < 3 ? `top-${i + 1}` : ""}>
            <span className="lb-rank">{i + 1}</span>
            <span className="row-main">
              <strong>{ordinal(i + 1)} place</strong>
              {rows[i] && (
                <span className="muted small">
                  {final ? "Won by" : "Now"}: {rows[i].name} · {rows[i].stars}★
                </span>
              )}
            </span>
            <strong className="prize-amount">{prize}</strong>
          </li>
        ))}
      </ol>
      <span className="muted small">
        Places follow the star race{event.sponsor ? "" : "."}
        {event.sponsor ? `. Sponsored by ${event.sponsor}.` : ""}
      </span>
    </section>
  );
}

const DAYS = [1, 2, 3, 4, 5, 6, 7];

function daysText(p: Player) {
  if (!p.days) return "All 7 days";
  return `Day ${p.days.join(", ")}`;
}

// Who signed up for a season that hasn't started, with the days they can play.
function SignUps({
  event,
  isAdmin,
  remove,
}: {
  event: Tournament;
  isAdmin: boolean;
  remove: (tag: string) => void;
}) {
  const players = event.players;
  // How many can play each war day: helps whoever picks the lineup.
  const perDay = DAYS.map(
    (d) => players.filter((p) => !p.days || p.days.includes(d)).length,
  );
  return (
    <section className="stack">
      <h2 className="display">Signed up</h2>
      {players.length > 0 && (
        <div className="panel day-counts">
          <span className="muted small">Available each war day</span>
          <div className="day-grid">
            {perDay.map((n, i) => (
              <div key={i} className="day-count">
                <strong>{n}</strong>
                <span className="muted small">Day {i + 1}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="panel">
        {!players.length ? (
          <p className="muted">
            {event.registrationOpen
              ? "Nobody has signed up yet."
              : "Sign-ups aren't open for this season."}
          </p>
        ) : (
          <ol className="list">
            {players.map((p) => (
              <li key={p.tag} className="row">
                <TownHall level={p.townHallLevel} />
                <div className="row-main">
                  <strong>
                    {p.name}
                    {p.verified && (
                      <span className="verified" title="Owner verified">
                        <BadgeCheck size={15} />
                      </span>
                    )}
                  </strong>
                  <span className="muted small">
                    {daysText(p)} · {p.tag}
                  </span>
                </div>
                {isAdmin && (
                  <button
                    className="icon-btn"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => {
                      if (confirm(`Remove ${p.name} from the sign-ups?`))
                        remove(p.tag);
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export function EventRules({ rules }: { rules: string[] }) {
  if (!rules.length)
    return (
      <section className="panel notice">
        <p className="muted">No rules have been set for this event yet.</p>
      </section>
    );
  return (
    <section className="stack">
      <h2 className="display">
        <ScrollText size={22} /> Event rules
      </h2>
      <ol className="rules panel">
        {rules.map((rule, i) => (
          <li key={i}>
            <span className="rule-num">{i + 1}</span>
            <p>{rule}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function stateLine(s: CwlSnapshot, clanTag: string) {
  if (seasonFinal(s)) return "Season ended · final standings";
  const wars = ourWars(s, clanTag);
  const live = wars.findIndex((w) => w?.state === "inWar");
  if (live >= 0) return `Battle day · Round ${live + 1} of 7`;
  const prep = wars.findIndex((w) => w?.state === "preparation");
  if (prep >= 0) return `Preparation day · Round ${prep + 1} of 7`;
  return "Preparation";
}

function ago(iso: string | null) {
  if (!iso) return null;
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours} h ago` : new Date(iso).toLocaleDateString();
}

function countdown(iso: string | null, verb: string) {
  if (!iso) return null;
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${verb} in ${h ? `${h}h ` : ""}${m}m`;
}

function Overview({
  event,
  snapshot: s,
  clanTag,
  syncedAt,
}: {
  event: Tournament;
  snapshot: CwlSnapshot;
  clanTag: string;
  syncedAt: string | null;
}) {
  const table = useMemo(() => standings(s), [s]);
  const place = placement(s, clanTag);
  const us = table.find((r) => r.clan.tag === clanTag);
  return (
    <div className="stack">
      <div className="panel cwl-status">
        <span className="pill live">
          <span className="dot" />
          {stateLine(s, clanTag)}
        </span>
        <span className="muted small">
          <Clock size={13} /> Updated {ago(syncedAt)}
        </span>
      </div>
      <StarRace snapshot={s} clanTag={clanTag} />
      <Prizes event={event} snapshot={s} clanTag={clanTag} />
      {us && (
        <div className="stat-tiles four">
          <div className="panel stat-tile">
            <strong>
              #{place}
              <span className="muted"> / {table.length}</span>
            </strong>
            <span className="muted small">League position</span>
          </div>
          <div className="panel stat-tile">
            <strong>
              {us.wins}–{us.losses}
              {us.ties ? `–${us.ties}` : ""}
            </strong>
            <span className="muted small">Won–lost</span>
          </div>
          <div className="panel stat-tile">
            <strong>{us.stars}★</strong>
            <span className="muted small">Stars (incl. win bonus)</span>
          </div>
          <div className="panel stat-tile">
            <strong>{Math.round(us.destruction)}%</strong>
            <span className="muted small">Total destruction</span>
          </div>
        </div>
      )}
      <section className="stack">
        <h2 className="display">League table</h2>
        <div className="panel leaderboard">
          <div className="lb-row cwl-row lb-head muted small">
            <span>#</span>
            <span>Clan</span>
            <span>W–L</span>
            <span>★</span>
            <span className="lb-wide">Dest. %</span>
          </div>
          {table.map((r, i) => (
            <div
              key={r.clan.tag}
              className={`lb-row cwl-row${r.clan.tag === clanTag ? " ours" : ""}`}
            >
              <span className="lb-rank">{i + 1}</span>
              <span className="lb-player">
                <ClanBadge src={r.clan.badge} />
                <span className="row-main">
                  <strong>{r.clan.name}</strong>
                  <span className="muted small">
                    {r.clan.level ? `Level ${r.clan.level}` : r.clan.tag}
                  </span>
                </span>
              </span>
              <span>
                {r.wins}–{r.losses}
              </span>
              <span className="gold-text">{r.stars}</span>
              <span className="lb-wide">{Math.round(r.destruction)}%</span>
            </div>
          ))}
        </div>
        <p className="muted small">
          Ranked like the game: stars (with 10 bonus stars per war won), then
          total destruction.
        </p>
      </section>
    </div>
  );
}

function ClanBadge({ src }: { src: string | null }) {
  return src ? (
    <img className="clan-badge" src={src} alt="" width={34} height={34} />
  ) : (
    <span className="clan-badge placeholder">
      <Shield size={16} />
    </span>
  );
}

function Rounds({
  snapshot: s,
  clanTag,
}: {
  snapshot: CwlSnapshot;
  clanTag: string;
}) {
  const ours = ourWars(s, clanTag);
  return (
    <div className="stack">
      {s.rounds.map((round, r) => (
        <RoundCard
          key={r}
          index={r}
          war={ours[r]}
          others={round.filter((w) => w !== ours[r])}
          defaultOpen={ours[r]?.state === "inWar"}
        />
      ))}
    </div>
  );
}

function RoundCard({
  index,
  war,
  others,
  defaultOpen,
}: {
  index: number;
  war: CwlWar | null;
  others: CwlWar[];
  defaultOpen: boolean;
}) {
  if (!war)
    return (
      <section className="panel round-card pending">
        <div className="row-between">
          <h3 className="display">Round {index + 1}</h3>
          <span className="pill">Not scheduled yet</span>
        </div>
      </section>
    );
  const winner = warWinner(war);
  const result =
    war.state === "warEnded"
      ? winner === war.clan.tag
        ? "win"
        : winner === war.opponent.tag
          ? "loss"
          : "tie"
      : null;
  const timing =
    war.state === "preparation"
      ? countdown(war.startTime, "Starts")
      : war.state === "inWar"
        ? countdown(war.endTime, "Ends")
        : null;
  return (
    <details
      className={`panel round-card ${result ?? war.state}`}
      open={defaultOpen}
    >
      <summary>
        <div className="row-between">
          <h3 className="display">Round {index + 1}</h3>
          <span
            className={`pill ${result ?? (war.state === "inWar" ? "live" : "")}`}
          >
            {result === "win"
              ? "Victory"
              : result === "loss"
                ? "Defeat"
                : result === "tie"
                  ? "Tie"
                  : war.state === "inWar"
                    ? "Battle day"
                    : "Preparation"}
          </span>
        </div>
        {war.hardMode && (
          <span className="pill hard center-self">Hard Mode</span>
        )}
        <div className="war-score">
          <WarSide side={war.clan} teamSize={war.teamSize} align="end" />
          <span className="vs">
            <Swords size={18} />
          </span>
          <WarSide side={war.opponent} teamSize={war.teamSize} align="start" />
        </div>
        {timing && <p className="muted small center-text">{timing}</p>}
      </summary>
      {war.state !== "preparation" && (
        <div className="stack war-detail">
          <AttackTable
            title="Our attacks"
            attackers={war.clan.members ?? []}
            defenders={war.opponent.members ?? []}
            ended={war.state === "warEnded"}
          />
          <AttackTable
            title="Their attacks"
            attackers={war.opponent.members ?? []}
            defenders={war.clan.members ?? []}
            ended={war.state === "warEnded"}
          />
        </div>
      )}
      {others.length > 0 && (
        <div className="other-wars">
          <span className="muted small">Other wars this round</span>
          {others.map((w) => (
            <div key={w.warTag} className="other-war small">
              <span className={warWinner(w) === w.clan.tag ? "gold-text" : ""}>
                {w.clan.name}
              </span>
              <strong>
                {w.clan.stars}–{w.opponent.stars}
              </strong>
              <span
                className={warWinner(w) === w.opponent.tag ? "gold-text" : ""}
              >
                {w.opponent.name}
              </span>
            </div>
          ))}
        </div>
      )}
    </details>
  );
}

function WarSide({
  side,
  teamSize,
  align,
}: {
  side: CwlWar["clan"];
  teamSize: number;
  align: "start" | "end";
}) {
  return (
    <div className={`war-side ${align}`}>
      <ClanBadge src={side.badge} />
      <div className="row-main">
        <strong className="war-name">{side.name}</strong>
        <span className="war-stars display">{side.stars}★</span>
        <span className="muted small">
          {side.destruction}% · {side.attacks}/{teamSize} attacks
        </span>
      </div>
    </div>
  );
}

function AttackTable({
  title,
  attackers,
  defenders,
  ended,
}: {
  title: string;
  attackers: CwlMember[];
  defenders: CwlMember[];
  ended: boolean;
}) {
  const byTag = new Map(defenders.map((d) => [d.tag, d]));
  return (
    <div>
      <h4 className="table-title">{title}</h4>
      <div className="attack-list">
        {attackers.map((m) => {
          const a = m.attack;
          const target = a ? byTag.get(a.defenderTag) : null;
          return (
            <div key={m.tag} className={`attack-line${a ? "" : " none"}`}>
              <span className="pos">{m.mapPosition}</span>
              <span className="row-main">
                <strong>{m.name}</strong>
                <span className="muted small">
                  {a
                    ? `→ #${target?.mapPosition ?? "?"} ${target?.name ?? ""}`
                    : ended
                      ? "Missed attack"
                      : "Not attacked yet"}
                </span>
              </span>
              {a ? (
                <span className="attack-result">
                  <span className="stars-text">
                    {"★".repeat(a.stars)}
                    <span className="dim">{"★".repeat(3 - a.stars)}</span>
                  </span>
                  <span className="muted small">
                    {a.destruction}%
                    {a.duration !== null ? ` · ${formatTime(a.duration)}` : ""}
                  </span>
                </span>
              ) : (
                <span className={ended ? "error-text small" : "muted small"}>
                  {ended ? "✕" : "…"}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// When the list stops changing: the end of the war still being played.
function provisionalNote(s: CwlSnapshot, clanTag: string) {
  const wars = ourWars(s, clanTag);
  const live = wars.findIndex((w) => w && w.state !== "warEnded");
  const unscheduled = wars.some((w) => !w);
  if (live < 0)
    return unscheduled
      ? "Places can change until the last round is played."
      : "Places can change until every war in the league has ended.";
  const end = wars[live]!.endTime;
  const when =
    end && !unscheduled && live === wars.length - 1
      ? ` The list becomes final when it ends, ${new Date(end).toLocaleString(
          undefined,
          { weekday: "short", hour: "numeric", minute: "2-digit" },
        )}.`
      : "";
  return `Round ${live + 1} is still being played, so places can change.${when}`;
}

const tieNote = {
  stars: null,
  defense: "Placed by defense",
  speed: "Placed by fastest 3★",
} as const;

function CwlPlayers({
  snapshot: s,
  clanTag,
  prizes,
}: {
  snapshot: CwlSnapshot;
  clanTag: string;
  prizes: string[];
}) {
  const rows = useMemo(() => playerRecords(s, clanTag), [s, clanTag]);
  const roster = s.clans.find((c) => c.tag === clanTag)?.roster.length ?? 0;
  if (!rows.length)
    return (
      <section className="panel notice">
        <p className="muted">
          Player records appear once the first battle day starts. {roster}{" "}
          players are on the CWL roster.
        </p>
      </section>
    );
  const final = seasonFinal(s);
  // Two accounts can have the same name; their tags tell them apart.
  const duplicated = new Set(
    rows
      .filter((r, i) => rows.some((o, j) => j !== i && o.name === r.name))
      .map((r) => r.name),
  );
  const shared = new Set(
    rows
      .filter((r, i) => rows.some((o, j) => j !== i && o.rank === r.rank))
      .map((r) => r.tag),
  );
  return (
    <section className="stack">
      <h2 className="display">Star race</h2>
      <div className={`panel standing-state${final ? " final" : ""}`}>
        {final ? <Lock size={18} /> : <Clock size={18} />}
        <div className="row-main">
          <strong>{final ? "Final standings" : "Provisional standings"}</strong>
          <span className="muted small">
            {final
              ? "CWL has ended. This list is locked and won't change."
              : provisionalNote(s, clanTag)}
          </span>
        </div>
      </div>
      <div className="panel rank-rules">
        <strong>How places are decided</strong>
        <ol>
          <li>
            <b>Most stars</b> across the whole CWL.
          </li>
          <li>
            <b>Defense:</b> fewest stars given up on your base (the best attack
            against it in each war, added up).
          </li>
          <li>
            <b>Fastest 3-star:</b> your quickest 3-star attack.
          </li>
        </ol>
        <span className="muted small">
          Each rule only matters when players are level on the ones before it.
          Players level on all three share the place. Everything comes straight
          from the game.
        </span>
      </div>
      <div className="panel leaderboard">
        <div className="lb-row cwl-player lb-head muted small">
          <span>#</span>
          <span>Player</span>
          <span title="Total stars">★</span>
          <span title="Stars given up on defense">Def</span>
          <span title="Fastest 3-star attack">Fast</span>
          <span className="lb-wide" title="Attacks used / wars in lineup">
            Hits
          </span>
          <span className="lb-wide" title="Three-star attacks">
            3★
          </span>
          <span className="lb-wide" title="Average destruction">
            Avg %
          </span>
        </div>
        {rows.map((r, i) => (
          <div
            key={r.tag}
            className={`lb-row cwl-player${r.rank <= 3 ? ` top-${r.rank}` : ""}`}
          >
            <span className="lb-rank">
              {shared.has(r.tag) ? "=" : ""}
              {r.rank}
            </span>
            <span className="lb-player">
              <TownHall level={r.townHallLevel} />
              <span className="row-main">
                <strong>{r.name}</strong>
                <span className={r.missed ? "error-text small" : "muted small"}>
                  {r.attacks}/{r.wars} attacks
                  {r.missed ? ` · ${r.missed} missed` : ""}
                  {r.defenses < r.wars
                    ? ` · base hit in ${r.defenses} of ${r.wars} wars`
                    : ""}
                </span>
                {shared.has(r.tag) ? (
                  <span className="tie-note">Shared place</span>
                ) : (
                  r.decidedBy &&
                  tieNote[r.decidedBy] && (
                    <span className="tie-note">{tieNote[r.decidedBy]}</span>
                  )
                )}
                {duplicated.has(r.name) && (
                  <span className="faint small">{r.tag}</span>
                )}
                {prizes[i] && r.stars > 0 && (
                  <span className="prize-note">
                    <Gift size={12} /> {prizes[i]}
                  </span>
                )}
              </span>
            </span>
            <span className="gold-text">{r.stars}</span>
            <span>{r.starsConceded}</span>
            <span>
              {r.fastestThree === null ? "–" : formatTime(r.fastestThree)}
            </span>
            <span className="lb-wide">
              {r.attacks}/{r.wars}
            </span>
            <span className="lb-wide">{r.threeStars}</span>
            <span className="lb-wide">{r.destruction}%</span>
          </div>
        ))}
      </div>
      <p className="muted small">
        ★ = total stars. Def = stars given up on defense (lower is better). Fast
        = quickest 3-star attack. A note under a name shows which rule placed
        that player below the one above.
      </p>
    </section>
  );
}

// Top three by stars: the season's winner and podium.
function StarRace({
  snapshot: s,
  clanTag,
}: {
  snapshot: CwlSnapshot;
  clanTag: string;
}) {
  const top = useMemo(
    () =>
      playerRecords(s, clanTag)
        .filter((r) => r.stars > 0)
        .slice(0, 3),
    [s, clanTag],
  );
  if (!top.length) return null;
  const ended = seasonFinal(s);
  const [first, ...rest] = top;
  return (
    <section className="panel star-race">
      <span className="eyebrow">
        {ended ? "CWL winner · final" : "Leading the star race · provisional"}
      </span>
      <div className="star-leader">
        <span className="crown">
          <Crown size={24} />
        </span>
        <div className="row-main">
          <strong className="display">{first.name}</strong>
          <span className="muted small">
            Def {first.starsConceded}
            {first.fastestThree !== null
              ? ` · fastest 3★ ${formatTime(first.fastestThree)}`
              : ""}
          </span>
        </div>
        <span className="star-total display">{first.stars}★</span>
      </div>
      {rest.length > 0 && (
        <div className="podium">
          {rest.map((r, i) => (
            <div key={r.tag} className={`podium-spot top-${i + 2}`}>
              <span className="lb-rank">{r.rank}</span>
              <span className="row-main">
                <strong>{r.name}</strong>
                <span className="muted small">
                  Def {r.starsConceded}
                  {r.fastestThree !== null
                    ? ` · ${formatTime(r.fastestThree)}`
                    : ""}
                </span>
              </span>
              <span className="gold-text">{r.stars}★</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
