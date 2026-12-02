"use client";

import {
  ArrowLeft,
  CalendarDays,
  Crown,
  Gift,
  HandCoins,
  Trophy,
  Users,
} from "lucide-react";
import {
  eventStatus,
  eventWinner,
  formatDate,
  pastEvents,
  statusLabel,
  upcomingEvents,
} from "@/lib/events";
import type { Tournament } from "@/lib/types";
import type { Actions, EventActions, EventTab } from "./app";
import { Bracket } from "./bracket";
import { Players } from "./players";
import { CwlView, EventRules } from "./cwl";
import { EventStats } from "./stats";
import { TeamsView } from "./teams";
import { leagueView } from "@/lib/teams";
import { placement, seasonFinal, starLeader } from "@/lib/cwl";

export function StatusPill({ event }: { event: Tournament }) {
  const status = eventStatus(event);
  return (
    <span className={`pill ${status}`}>
      <span className="dot" />
      {event.kind === "cwl" && !event.cwl?.snapshot && !event.registrationOpen
        ? "Starts with CWL"
        : statusLabel[status]}
    </span>
  );
}

// A CWL season set up for sign-ups that hasn't started yet.
export const cwlSignUps = (event: Tournament) =>
  event.kind === "cwl" && !event.cwl?.snapshot;

function Sponsor({ event }: { event: Tournament }) {
  return event.sponsor ? (
    <span>
      <HandCoins size={15} /> Sponsored by {event.sponsor}
    </span>
  ) : null;
}

function cwlPlaceText(event: Tournament, clanTag: string) {
  const snap = event.cwl!.snapshot!;
  const place = placement(snap, clanTag);
  if (!place) return "In the league";
  return seasonFinal(snap)
    ? `Finished #${place} of ${snap.clans.length}`
    : `Currently #${place} of ${snap.clans.length}`;
}

function cwlLeaderText(event: Tournament, clanTag: string) {
  const snap = event.cwl!.snapshot!;
  const top = starLeader(snap, clanTag);
  if (!top) return null;
  return `${seasonFinal(snap) ? "Winner" : "Leading"}: ${top.name} · ${top.stars}★`;
}

export function EventCard({
  event,
  clanTag,
}: {
  event: Tournament;
  clanTag: string;
}) {
  const status = eventStatus(event);
  const winner = eventWinner(event);
  const winnerName = event.players.find((p) => p.tag === winner)?.name;
  const date = formatDate(event.startsAt);
  const fill = Math.min(100, (event.players.length / event.maxPlayers) * 100);
  return (
    <a className={`event-card ${status}`} href={`#event/${event.id}`}>
      <div className="event-card-top">
        <StatusPill event={event} />
        <span className="muted small">{formatLabel(event)}</span>
      </div>
      <h3 className="display">{event.name}</h3>
      {event.description && (
        <p className="event-desc muted small">{event.description}</p>
      )}
      <div className="event-meta">
        {date && (
          <span>
            <CalendarDays size={15} /> {date}
          </span>
        )}
        {event.prize && (
          <span>
            <Gift size={15} /> {event.prize}
          </span>
        )}
        <Sponsor event={event} />
        {event.kind === "knockout" && (
          <span>
            <Users size={15} /> {event.players.length}/{event.maxPlayers}
          </span>
        )}
        {cwlSignUps(event) && event.players.length > 0 && (
          <span>
            <Users size={15} /> {event.players.length} signed up
          </span>
        )}
      </div>
      {cwlSignUps(event) ? (
        <span className="muted small">
          {event.registrationOpen
            ? "Sign up with the days you can play. Fills in automatically when CWL starts."
            : "Fills in automatically when CWL starts. No sign-up needed."}
        </span>
      ) : event.cwl?.snapshot ? (
        <>
          {cwlLeaderText(event, clanTag) && (
            <div className="event-winner">
              <Crown size={16} /> {cwlLeaderText(event, clanTag)}
            </div>
          )}
          <span className="muted small">
            <Trophy size={13} /> {cwlPlaceText(event, clanTag)}
          </span>
        </>
      ) : teamsWinner(event) ? (
        <div className="event-winner">
          <Crown size={16} /> {teamsWinner(event)}
        </div>
      ) : winnerName ? (
        <div className="event-winner">
          <Crown size={16} /> {winnerName}
        </div>
      ) : (
        <div className="meter" aria-hidden>
          <span style={{ width: `${fill}%` }} />
        </div>
      )}
      <span className="event-cta">
        {event.kind === "cwl"
          ? status === "live"
            ? "Follow the star race →"
            : status === "open"
              ? "Sign up →"
              : "View →"
          : status === "open"
            ? "Register →"
            : status === "live"
              ? event.kind === "teams"
                ? "Follow the league →"
                : "Follow bracket →"
              : "View →"}
      </span>
    </a>
  );
}

export function EventsList({ state }: Actions) {
  const upcoming = upcomingEvents(state.hub);
  const past = pastEvents(state.hub);
  return (
    <div className="page">
      <div className="page-head">
        <h1 className="display">Events</h1>
        <p className="muted">Tap an event to see its bracket and players.</p>
      </div>
      {upcoming.length ? (
        <div className="event-grid">
          {upcoming.map((e) => (
            <EventCard key={e.id} event={e} clanTag={state.hub.clanTag} />
          ))}
        </div>
      ) : (
        <div className="panel empty">
          <p>No upcoming events.</p>
        </div>
      )}
      {past.length > 0 && (
        <>
          <h2 className="display sub-head">Past events</h2>
          <div className="event-grid">
            {past.map((e) => (
              <EventCard key={e.id} event={e} clanTag={state.hub.clanTag} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function formatLabel(event: Tournament) {
  if (event.kind === "cwl") return "Clan War League";
  if (event.kind === "teams")
    return `Team league · TH${event.teams?.minTownHall ?? 18}+`;
  return `Best of ${event.format}`;
}

function teamsWinner(event: Tournament) {
  if (event.kind !== "teams") return null;
  const champ = leagueView(event)?.champion ?? null;
  if (champ === null) return null;
  return `${event.teams!.teamNames[champ]} · leader ${event.teams!.leaders[champ]?.name}`;
}

export function EventPage(props: EventActions & { tab: EventTab | null }) {
  const { event, state } = props;
  const cwl = event.kind === "cwl";
  const teams = event.kind === "teams";
  const tabs: [EventTab, string][] = cwl
    ? [
        ["overview", "Overview"],
        ["rounds", "Rounds"],
        ["players", "Players"],
        ["rules", "Rules"],
      ]
    : teams
      ? [
          ["teams", "Teams"],
          ["matches", "Matches"],
          ["table", "Table"],
          ["players", "Players"],
          ["rules", "Rules"],
        ]
      : [
          ["bracket", "Bracket"],
          ["players", `Players · ${event.players.length}`],
          ["stats", "Stats"],
          ["rules", "Rules"],
        ];
  const tab = tabs.find(([id]) => id === props.tab)?.[0] ?? tabs[0][0];
  const status = eventStatus(event);
  const date = formatDate(event.startsAt);
  const canRegister =
    (event.kind !== "cwl" || cwlSignUps(event)) &&
    status === "open" &&
    event.players.length < event.maxPlayers;
  return (
    <div className="page">
      <a className="back" href="#events">
        <ArrowLeft size={16} /> Events
      </a>
      <section className="event-hero panel">
        <div className="event-hero-top">
          <StatusPill event={event} />
          <span className="muted small">{formatLabel(event)}</span>
        </div>
        <h1 className="display">{event.name}</h1>
        {event.description && <p className="muted">{event.description}</p>}
        <div className="event-meta">
          {date && (
            <span>
              <CalendarDays size={15} /> {date}
            </span>
          )}
          {event.prize && (
            <span>
              <Gift size={15} /> {event.prize}
            </span>
          )}
          <Sponsor event={event} />
          {cwl && event.cwl?.snapshot ? (
            <span>
              <Trophy size={15} /> {cwlPlaceText(event, state.hub.clanTag)}
            </span>
          ) : cwl ? (
            <span>
              <Users size={15} /> {event.players.length} signed up
            </span>
          ) : (
            <span>
              <Users size={15} /> {event.players.length} of {event.maxPlayers}{" "}
              players
            </span>
          )}
        </div>
        {canRegister && (
          <a className="btn primary" href={`#register/${event.id}`}>
            {cwl ? "Sign up for CWL" : "Register for this event"}
          </a>
        )}
      </section>
      <div className="segmented wide" role="tablist">
        {tabs.map(([id, label], n) => (
          <a
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "active" : ""}
            href={`#event/${event.id}${n ? `/${id}` : ""}`}
          >
            {label}
          </a>
        ))}
      </div>
      {cwl ? (
        <CwlView
          event={event}
          clanTag={state.hub.clanTag}
          isAdmin={Boolean(state.admin)}
          remove={(tag) => props.admin({ type: "removePlayer", tag })}
          tab={
            tab === "rounds" || tab === "players" || tab === "rules"
              ? tab
              : "overview"
          }
        />
      ) : teams && tab !== "players" && tab !== "rules" ? (
        <TeamsView
          {...props}
          tab={tab === "matches" || tab === "table" ? tab : "teams"}
        />
      ) : tab === "bracket" ? (
        <Bracket {...props} />
      ) : tab === "players" ? (
        <Players {...props} />
      ) : tab === "rules" ? (
        <EventRules rules={event.rules} />
      ) : (
        <EventStats event={event} />
      )}
    </div>
  );
}
