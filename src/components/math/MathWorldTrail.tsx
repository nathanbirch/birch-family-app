"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import styles from "./math-world.module.css";

export const MATH_WORLD_ZONES = [
  { name: "Bubble Meadow", theme: "meadow", unlockAt: 0 },
  { name: "Coral Reef", theme: "reef", unlockAt: 2 },
  { name: "Jelly Jungle", theme: "jungle", unlockAt: 5 },
  { name: "Cloud Castle", theme: "sky", unlockAt: 9 },
  { name: "Moon Base", theme: "moon", unlockAt: 14 },
  { name: "Aurora Peak", theme: "aurora", unlockAt: 20 },
] as const;

const MAP_WIDTH = 360;
const MAP_HEIGHT = 427;
const TRAIL_ORIGIN = { x: 34, y: 32 };
const TRAIL_STOPS = [
  { x: 60, y: 55, side: "right", route: "C 35 35 42 48 60 55" },
  { x: 280, y: 105, side: "left", route: "C 118 90 253 56 280 105" },
  { x: 78, y: 166, side: "right", route: "C 299 148 140 130 78 166" },
  { x: 271, y: 233, side: "left", route: "C 32 202 238 190 271 233" },
  { x: 77, y: 295, side: "right", route: "C 302 277 115 259 77 295" },
  { x: 282, y: 362, side: "left", route: "C 43 329 244 319 282 362" },
] as const;

function pathThrough(index: number) {
  return [`M ${TRAIL_ORIGIN.x} ${TRAIL_ORIGIN.y}`, ...TRAIL_STOPS.slice(0, index + 1).map((stop) => stop.route)].join(" ");
}

const FULL_ROUTE = pathThrough(TRAIL_STOPS.length - 1);
const destination = (x: number, y: number) => `translate(${x} ${y})`;
type TrailMember = { name: string; imageSrc?: string };

type World = (typeof MATH_WORLD_ZONES)[number];
type Theme = World["theme"];
const countQuests = (value: number) => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;

export function worldForQuests(lifetime: number): World {
  const quests = countQuests(lifetime);
  let current: World = MATH_WORLD_ZONES[0];
  for (const world of MATH_WORLD_ZONES) {
    if (quests < world.unlockAt) break;
    current = world;
  }
  return current;
}

function WorldIcon({ theme }: { theme: Theme }) {
  return (
    <svg viewBox="0 0 52 52" fill="none" aria-hidden="true" className={styles.worldIcon}>
      {theme === "meadow" && <>
        <path d="m13 43 5-10 6 10m4 0 4-13 8 13" stroke="#e7ffb1" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="23" r="9.5" fill="#77ecbd" stroke="#e9ffe1" strokeWidth="2" />
        <circle cx="39" cy="14" r="5" fill="#ffe38a" stroke="#fff5ca" strokeWidth="1.5" />
        <circle cx="13.5" cy="12.5" r="3.5" fill="#c8ffb3" />
        <path d="M20 22c.8-2.8 2.5-4 5.2-4.3" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </>}
      {theme === "reef" && <>
        <path d="M25 43V18m0 17-9-7-4-8m13 11 10-8 3-8m-13 9-5-5-1-8m-2 25-5-3m23 4 5-6" stroke="#ffb5c6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10 44h32" stroke="#ffe198" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="34" cy="9" r="3" stroke="#a6f6ff" strokeWidth="1.5" />
        <circle cx="44" cy="21" r="2.5" stroke="#a6f6ff" strokeWidth="1.5" />
        <circle cx="9" cy="12" r="2" fill="#a6f6ff" />
      </>}
      {theme === "jungle" && <>
        <path d="M26 43V22m0 12-8-7m8-1 9-8" stroke="#dcffad" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M25 24C11 24 8 16 10 11c6 0 14 4 15 13Z" fill="#92ef9c" stroke="#eaffd3" strokeWidth="1.5" />
        <path d="M28 25c2-14 10-16 16-15 0 7-5 14-16 15Z" fill="#5fe7bd" stroke="#eaffd3" strokeWidth="1.5" />
        <path d="M25 35c-13 2-18-4-17-8 8-1 13 1 17 8Z" fill="#a5f19c" stroke="#d2ffc3" strokeWidth="1.2" />
        <path d="M27 39c6-12 12-11 16-9-1 5-6 9-16 9Z" fill="#f6e376" stroke="#fff0b5" strokeWidth="1.2" />
      </>}
      {theme === "sky" && <>
        <path d="M7 36a6.2 6.2 0 0 1 9.5-5 8.5 8.5 0 0 1 15-2 7 7 0 1 1 5 12H13a6 6 0 0 1-6-5Z" fill="#c9eeff" stroke="#edfaff" strokeWidth="1.8" />
        <path d="M18 30V18h3v3h4v-3h3v13m3-3V13h3v3h4v-3h3v18" fill="#8daeff" stroke="#edfaff" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M27 10V5l9 3-9 2Z" fill="#ffe492" stroke="#fff0b3" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="10" cy="19" r="2.2" fill="#fff3bc" />
      </>}
      {theme === "moon" && <>
        <path d="M11 39h29" stroke="#b8caff" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M16 38a10 10 0 0 1 20 0" fill="#9da7fa" stroke="#e8eaff" strokeWidth="1.8" />
        <path d="M26 27v-7m0 3h6" stroke="#f0e7ff" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M36 12a9 9 0 0 1-11 8 9 9 0 1 0 11-8Z" fill="#ffe8a2" stroke="#fff2ba" strokeWidth="1.5" />
        <path d="M12 11v7m-3.5-3.5h7M42 23v5m-2.5-2.5h5" stroke="#c2f9ff" strokeWidth="1.8" strokeLinecap="round" />
      </>}
      {theme === "aurora" && <>
        <path d="m8 41 12-15 6 7 7-11 11 19H8Z" fill="#778af0" stroke="#e5dcff" strokeWidth="1.9" strokeLinejoin="round" />
        <path d="m16 31 4-5 6 7m4-6 3-5 5 8" stroke="#fff3ff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7 25c11-22 29-2 37-13M10 20c8-15 27-3 32-12" stroke="#9ff6d7" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="22" cy="10" r="2" fill="#ffe4fa" />
      </>}
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={styles.lock}>
      <path d="M5 7V5a3 3 0 0 1 6 0v2m-7 0h8a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="10.5" r="1" fill="currentColor" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={styles.chevron}>
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={styles.check}>
      <path d="m4 8 2.7 2.6L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type TrailAction = { onStartChallenge?: () => void };

function TrailMap({ currentIndex, open, member, onStartChallenge }: { currentIndex: number; open: boolean; member?: TrailMember } & TrailAction) {
  const pathRef = useRef<SVGPathElement>(null);
  const avatarRef = useRef<SVGGElement>(null);
  const gradientId = useId();
  const clipId = useId();
  const current = TRAIL_STOPS[currentIndex]!;
  const reached = pathThrough(currentIndex);
  const resting = destination(current.x, current.y);
  const initial = Array.from(member?.name.trim() ?? "")[0]?.toLocaleUpperCase() ?? "★";
  // The family portraits are local. Never give an external URL to this layer.
  const portrait = member?.imageSrc?.startsWith("/avatars/") ? member.imageSrc : null;
  const hasMember = !!member;

  useEffect(() => {
    const avatar = avatarRef.current;
    const route = pathRef.current;
    if (!open || !hasMember || !avatar || !route) return;
    avatar.setAttribute("transform", resting);
    const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : undefined;
    if (media?.matches || typeof route.getTotalLength !== "function") return;

    let length: number;
    try { length = route.getTotalLength(); }
    catch { return; }
    if (!Number.isFinite(length) || length <= 0) return;

    let frame = 0;
    let started: number | undefined;
    const duration = 650 + currentIndex * 240;
    function move(time: number) {
      if (started === undefined) started = time;
      const elapsed = Math.min(1, (time - started) / duration);
      const progress = elapsed * elapsed * (3 - 2 * elapsed);
      try {
        if (elapsed < 1 && !media?.matches) {
          const point = route!.getPointAtLength(Math.min(length, progress * length));
          if (Number.isFinite(point.x) && Number.isFinite(point.y)) {
            avatar!.setAttribute("transform", destination(point.x, point.y));
            frame = requestAnimationFrame(move);
            return;
          }
        }
      } catch { /* Leave a static marker if this engine cannot measure the SVG. */ }
      avatar!.setAttribute("transform", resting);
    }
    // Start immediately at the trailhead; the fallback transform is set above.
    try {
      const point = route.getPointAtLength(0);
      if (Number.isFinite(point.x) && Number.isFinite(point.y)) avatar.setAttribute("transform", destination(point.x, point.y));
    } catch { return; }
    frame = requestAnimationFrame(move);
    return () => {
      cancelAnimationFrame(frame);
      avatar.setAttribute("transform", resting);
    };
  }, [currentIndex, resting, open, hasMember, member?.name]);

  return (
    <div className={styles.map} data-map="math-world">
      <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className={styles.mapDrawing} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="150" x2="210" y1="32" y2="362">
            <stop offset="0" stopColor="#b7ffa2" />
            <stop offset=".53" stopColor="#8ef6ef" />
            <stop offset="1" stopColor="#e6bdff" />
          </linearGradient>
        </defs>
        <g className={styles.terrain}>
          <path d="M0 116C37 142 47 156 32 176S16 222 0 233M0 104c48 30 65 47 44 78S24 231 0 246M0 93c48 26 87 47 57 94S32 239 0 260" />
          <path d="M360 134c-39 2-60 25-50 43s34 31 50 35m0-93c-50 5-74 30-61 60 10 23 37 39 61 46m0-122c-61 4-92 34-73 77 14 32 47 52 73 59" />
          <path d="M0 291c19-16 42-11 48 6 9 24-23 35-48 42m0-62c22-15 50-12 60 14 12 32-29 48-60 55" />
          <path d="M360 341c-48 9-75 38-68 63 2 9 11 16 20 23m48-99c-63 13-89 44-81 80 2 7 6 13 11 19m70-111c-69 14-107 46-95 91 2 7 5 13 9 20" />
        </g>
        <g className={styles.mapSparkles}>
          <path d="M36 29v12m-6-6h12m84 19v8m-4-4h8m183-26v8m-4-4h8m22 110v10m-5-5h10M30 229v7m-3.5-3.5h7m309 42v8m-4-4h8m-110 95v8m-4-4h8m-89 19v10m-5-5h10" />
          <circle cx="23" cy="196" r="2" /><circle cx="173" cy="57" r="2" /><circle cx="323" cy="249" r="2" /><circle cx="145" cy="387" r="2" />
        </g>
        <path d={FULL_ROUTE} className={styles.routeBed} />
        <path d={FULL_ROUTE} className={styles.routeLocked} data-trail="full" />
        <path d={reached} className={styles.routeLit} stroke={`url(#${gradientId})`} data-trail="lit" ref={pathRef} />
        <path d={reached} className={styles.routeDots} />
        <circle cx={TRAIL_ORIGIN.x} cy={TRAIL_ORIGIN.y} r="4" className={styles.startDot} />
      </svg>
      <ol className={styles.zones} aria-label="Math World trail">
        {MATH_WORLD_ZONES.map((zone, index) => {
          const isCurrent = index === currentIndex;
          const locked = index > currentIndex;
          const stop = TRAIL_STOPS[index]!;
          const playable = isCurrent && !!onStartChallenge;
          const label = (
            <>
              <span className={styles.zonePicture}>
                <WorldIcon theme={zone.theme} />
                {!locked && !isCurrent && <span className={styles.checkBadge}><CheckIcon /></span>}
              </span>
              <span className={styles.zoneCopy}>
                <span className={styles.zoneName}>{zone.name}</span>
                <span className={styles.zoneStatus}>
                  {locked && <LockIcon />}
                  {playable ? <><span aria-hidden="true">▶</span> Play challenge</> : isCurrent ? "You are here" : locked ? `${zone.unlockAt} quests` : "Cleared"}
                </span>
              </span>
            </>
          );
          return (
            <li key={zone.theme} className={styles.zone} data-zone={zone.theme} data-side={stop.side} data-status={isCurrent ? "current" : locked ? "locked" : "unlocked"} aria-current={isCurrent ? "step" : undefined} style={{ "--stop-x": `${100 * stop.x / MAP_WIDTH}%`, "--stop-y": `${100 * stop.y / MAP_HEIGHT}%` } as CSSProperties}>
              {playable ? (
                <button type="button" className={styles.zoneButton} onClick={onStartChallenge} aria-label={`Start a 3-minute challenge at ${zone.name}`}>
                  <span className={styles.zoneAnchor}>{label}</span>
                </button>
              ) : label}
            </li>
          );
        })}
      </ol>
      <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className={styles.mapWalker} aria-hidden="true">
        <defs><clipPath id={clipId}><circle cy="-26" r="14" /></clipPath></defs>
        {member && (
          <g transform={resting} ref={avatarRef} data-world-avatar="">
            <path d="m-7-14 7 9 7-9Z" fill="#fff4cc" />
            <circle cy="-26" r="16.5" className={styles.walkerRing} />
            <text y="-25" textAnchor="middle" dominantBaseline="central" className={styles.walkerInitial}>{initial}</text>
            {portrait && <image key={portrait} href={portrait} x="-14" y="-40" width="28" height="28" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clipId})`} onError={(event) => event.currentTarget.setAttribute("visibility", "hidden")} />}
          </g>
        )}
      </svg>
    </div>
  );
}

export function MathWorldTrail({ lifetime, today, expanded, member, onStartChallenge }: { lifetime: number; today: number; expanded?: boolean; member?: TrailMember } & TrailAction) {
  const total = countQuests(lifetime);
  const todayCount = countQuests(today);
  const world = worldForQuests(total);
  const currentIndex = MATH_WORLD_ZONES.indexOf(world);
  const nextWorld = MATH_WORLD_ZONES[currentIndex + 1];
  const remaining = nextWorld ? nextWorld.unlockAt - total : 0;
  const progressLabel = nextWorld ? `${remaining} more ${remaining === 1 ? "quest" : "quests"} to ${nextWorld.name}` : "All six worlds unlocked!";
  const progressMax = nextWorld ? nextWorld.unlockAt - world.unlockAt : 1;
  const progressValue = nextWorld ? total - world.unlockAt : 1;
  const [open, setOpen] = useState(!!expanded);

  return (
    <details className={styles.trail} data-world={world.theme} open={expanded} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className={styles.summary}>
        <span className={styles.emblem} data-zone={world.theme}><WorldIcon theme={world.theme} /></span>
        <span className={styles.headline}>
          <span className={styles.eyebrow}>Math World</span>
          <span className={styles.activeName}>{world.name}</span>
          <span className={styles.next}>{progressLabel}</span>
        </span>
        <span className={styles.disclosure}>
          <span className={styles.showOnly}>View trail</span>
          <span className={styles.hideOnly}>Hide trail</span>
          <Chevron />
        </span>
      </summary>
      <div className={styles.content}>
        <div className={styles.progressBox}>
          <div className={styles.tally}><span>{total} {total === 1 ? "quest" : "quests"} completed</span><span>{todayCount} today</span></div>
          <progress className={styles.progress} aria-label={nextWorld ? `Progress toward ${nextWorld.name}` : "All worlds unlocked"} value={progressValue} max={progressMax} />
        </div>
        <TrailMap currentIndex={currentIndex} open={open} member={member} onStartChallenge={onStartChallenge} />
      </div>
    </details>
  );
}
