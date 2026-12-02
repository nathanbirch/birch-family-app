import styles from "./math-world.module.css";

export const MATH_WORLD_ZONES = [
  { name: "Bubble Meadow", theme: "meadow", unlockAt: 0 },
  { name: "Coral Reef", theme: "reef", unlockAt: 2 },
  { name: "Jelly Jungle", theme: "jungle", unlockAt: 5 },
  { name: "Cloud Castle", theme: "sky", unlockAt: 9 },
  { name: "Moon Base", theme: "moon", unlockAt: 14 },
  { name: "Aurora Peak", theme: "aurora", unlockAt: 20 },
] as const;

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

export function MathWorldTrail({ lifetime, today, expanded }: { lifetime: number; today: number; expanded?: boolean }) {
  const total = countQuests(lifetime);
  const todayCount = countQuests(today);
  const world = worldForQuests(total);
  const nextWorld = MATH_WORLD_ZONES.find((zone) => zone.unlockAt > total);
  const remaining = nextWorld ? nextWorld.unlockAt - total : 0;
  const progressLabel = nextWorld ? `${remaining} more ${remaining === 1 ? "quest" : "quests"} to ${nextWorld.name}` : "All six worlds unlocked!";
  const progressMax = nextWorld ? nextWorld.unlockAt - world.unlockAt : 1;
  const progressValue = nextWorld ? total - world.unlockAt : 1;

  return (
    <details className={styles.trail} data-world={world.theme} open={expanded}>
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
        <ol className={styles.zones} aria-label="Math World trail">
          {MATH_WORLD_ZONES.map((zone) => {
            const current = world.theme === zone.theme;
            const locked = total < zone.unlockAt;
            return (
              <li key={zone.theme} className={styles.zone} data-zone={zone.theme} data-status={current ? "current" : locked ? "locked" : "unlocked"} aria-current={current ? "step" : undefined}>
                <span className={styles.zonePicture}><WorldIcon theme={zone.theme} /></span>
                <span className={styles.zoneName}>{zone.name}</span>
                <span className={styles.zoneStatus}>
                  {locked && <LockIcon />}
                  {current ? "You are here" : locked ? `${zone.unlockAt} quests` : "Unlocked"}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </details>
  );
}
