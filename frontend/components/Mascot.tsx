/*
 * The three agents as small characters. Each takes its agent colour from the theme
 * (--a-planner, --a-coder, --a-reviewer) and shows a mood that matches what it is doing:
 *   idle  - waiting, blinks now and then
 *   work  - busy, bobs gently (the Coder's antenna light pulses)
 *   happy - its part passed
 *   sad   - a test failed; worried brows and a sweat drop
 */

export type MascotAgent = "planner" | "coder" | "reviewer";
export type Mood = "idle" | "work" | "happy" | "sad";

const INK = "#15121a";
const LIGHT = "#f6fff9";

function Eyes({ mood, x1, x2, y, onDark = false }: { mood: Mood; x1: number; x2: number; y: number; onDark?: boolean }) {
  const pupil = onDark ? LIGHT : INK;
  if (mood === "happy") {
    return (
      <g className="m-eyes" fill="none" stroke={pupil} strokeWidth="2.2" strokeLinecap="round">
        <g className="m-pupils">
          <path d={`M${x1 - 3} ${y + 1} Q${x1} ${y - 3} ${x1 + 3} ${y + 1}`} />
          <path d={`M${x2 - 3} ${y + 1} Q${x2} ${y - 3} ${x2 + 3} ${y + 1}`} />
        </g>
      </g>
    );
  }
  const look = mood === "work" ? 1.2 : 0; // eyes look down at the work
  return (
    <g className="m-eyes">
      {!onDark && (
        <>
          <circle cx={x1} cy={y} r="5" fill="#fff" />
          <circle cx={x2} cy={y} r="5" fill="#fff" />
        </>
      )}
      <g className="m-pupils">
      {onDark ? (
        <>
          <rect x={x1 - 2} y={y - 3 + look} width="4" height={mood === "sad" ? 4 : 6} rx="1.6" fill={pupil} />
          <rect x={x2 - 2} y={y - 3 + look} width="4" height={mood === "sad" ? 4 : 6} rx="1.6" fill={pupil} />
        </>
      ) : (
        <>
          <circle cx={x1} cy={y + look} r={mood === "sad" ? 2 : 2.5} fill={pupil} />
          <circle cx={x2} cy={y + look} r={mood === "sad" ? 2 : 2.5} fill={pupil} />
        </>
      )}
      </g>
      {mood === "sad" && (
        <g stroke={pupil} strokeWidth="1.8" strokeLinecap="round">
          <path d={`M${x1 - 4} ${y - 7} L${x1 + 2} ${y - 5.5}`} />
          <path d={`M${x2 + 4} ${y - 7} L${x2 - 2} ${y - 5.5}`} />
        </g>
      )}
    </g>
  );
}

function Mouth({ mood, y, onDark = false }: { mood: Mood; y: number; onDark?: boolean }) {
  const c = onDark ? LIGHT : INK;
  const d =
    mood === "happy" ? `M19 ${y - 1} Q24 ${y + 5} 29 ${y - 1}` :
    mood === "sad" ? `M20 ${y + 2} Q24 ${y - 2} 28 ${y + 2}` :
    mood === "work" ? `M21.5 ${y} H26.5` :
    `M20.5 ${y} Q24 ${y + 2.6} 27.5 ${y}`;
  return <path className="m-mouth" d={d} fill="none" stroke={c} strokeWidth="1.9" strokeLinecap="round" />;
}

function Sweat() {
  return <path className="m-sweat" d="M40 9 q2.6 3.6 0 6 q-2.6 -2.4 0 -6 z" fill="#7cc4ff" />;
}

export default function Mascot({
  agent,
  mood = "idle",
  size = 32,
  title,
}: {
  agent: MascotAgent;
  mood?: Mood;
  size?: number;
  title?: string;
}) {
  return (
    <svg
      className={`mascot m-${agent} m-${mood}`}
      data-agent={agent}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <g className="m-body">
        {agent === "planner" && (
          <>
            {/* owl: ear tufts and a round body; holds a tiny notepad */}
            <path d="M11 15 L8 4 L18 10 Z M37 15 L40 4 L30 10 Z" fill="var(--agent)" />
            <path d="M8 21 Q8 8 24 8 Q40 8 40 21 V33 Q40 42 31 42 H17 Q8 42 8 33 Z" fill="var(--agent)" />
            <path d="M15 36 Q24 41 33 36" fill="none" stroke="rgb(255 255 255 / 0.35)" strokeWidth="2" strokeLinecap="round" />
            <Eyes mood={mood} x1={17} x2={31} y={22} />
            <path d="M22.4 27.5 L24 30 L25.6 27.5 Z" fill="var(--c-sun, #ffb38a)" />
            {mood === "happy" && (
              <g fill="#ff8fa3" opacity="0.7">
                <circle cx="12.5" cy="28" r="2.6" />
                <circle cx="35.5" cy="28" r="2.6" />
              </g>
            )}
          </>
        )}
        {agent === "coder" && (
          <>
            {/* robot: antenna with a status light and a visor */}
            <path d="M24 12 V6" stroke="var(--agent)" strokeWidth="2.4" strokeLinecap="round" />
            <circle className="m-antenna" cx="24" cy="5" r="2.8" fill={mood === "sad" ? "#ff6b5b" : "var(--c-sun, #ffb38a)"} />
            <rect x="7" y="12" width="34" height="29" rx="10" fill="var(--agent)" />
            <rect x="11.5" y="17" width="25" height="17" rx="6" fill={INK} />
            <Eyes mood={mood} x1={18.5} x2={29.5} y={24} onDark />
            <Mouth mood={mood} y={30.5} onDark />
            <rect x="4" y="22" width="3.5" height="9" rx="1.75" fill="var(--agent)" />
            <rect x="40.5" y="22" width="3.5" height="9" rx="1.75" fill="var(--agent)" />
          </>
        )}
        {agent === "reviewer" && (
          <>
            {/* inspector: round body, a magnifier monocle over one eye */}
            <circle cx="24" cy="26" r="17" fill="var(--agent)" />
            <path d="M14 11 Q24 4 34 11" fill="none" stroke="var(--agent)" strokeWidth="3" strokeLinecap="round" />
            <Eyes mood={mood} x1={17} x2={31} y={24} />
            <circle className="m-lens" cx="31" cy="24" r="7.5" fill="rgb(255 255 255 / 0.18)" stroke={INK} strokeWidth="2.2" />
            <path d="M36.5 29.5 L42 36" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
            <Mouth mood={mood} y={33} />
          </>
        )}
        {mood === "sad" && <Sweat />}
      </g>
    </svg>
  );
}

/** The three agents side by side, slightly overlapping. */
export function Crew({ size = 24, moods }: { size?: number; moods?: Partial<Record<MascotAgent, Mood>> }) {
  return (
    <span className="crew-mascots" aria-hidden>
      <Mascot agent="planner" size={size} mood={moods?.planner} />
      <Mascot agent="coder" size={size} mood={moods?.coder} />
      <Mascot agent="reviewer" size={size} mood={moods?.reviewer} />
    </span>
  );
}
