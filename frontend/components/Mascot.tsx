/*
 * The agents as small characters: the research crew (Search, Summarize, Writer, Critic) and the
 * code crew (Planner, Coder, Reviewer). Each takes its agent colour from the theme and shows a mood that matches what it is doing:
 *   idle  - waiting, blinks now and then
 *   work  - busy, bobs gently (the Coder's antenna light pulses)
 *   happy - its part passed
 *   sad   - a test failed; worried brows and a sweat drop
 */

export type MascotAgent = "planner" | "coder" | "reviewer" | "search" | "summarizer" | "writer" | "critic";
export type CodeAgent = "planner" | "coder" | "reviewer";
export type Mode = "research" | "code";
export const CREWS: Record<Mode, MascotAgent[]> = {
  research: ["search", "summarizer", "writer", "critic"],
  code: ["planner", "coder", "reviewer"],
};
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
            <path className="m-beak" d="M22.4 27.5 L24 30 L25.6 27.5 Z" fill="var(--c-sun, #ffb38a)" />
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
        {agent === "search" && (
          <>
            {/* scout: round body, binoculars over the eyes */}
            <path d="M10 14 Q24 2 38 14" fill="none" stroke="var(--agent)" strokeWidth="3" strokeLinecap="round" />
            <rect x="8" y="12" width="32" height="30" rx="14" fill="var(--agent)" />
            <g className="m-scope">
              <rect x="11" y="17" width="11" height="11" rx="5.5" fill={INK} />
              <rect x="26" y="17" width="11" height="11" rx="5.5" fill={INK} />
              <rect x="21" y="20" width="6" height="4" fill={INK} />
            </g>
            <Eyes mood={mood} x1={16.5} x2={31.5} y={22.5} onDark />
            <Mouth mood={mood} y={35} />
          </>
        )}
        {agent === "summarizer" && (
          <>
            {/* note-taker: soft square body with a highlighter */}
            <rect x="8" y="9" width="32" height="33" rx="11" fill="var(--agent)" />
            <path d="M8 18 H40" stroke="rgb(255 255 255 / 0.3)" strokeWidth="2" />
            <Eyes mood={mood} x1={17} x2={31} y={24} />
            <Mouth mood={mood} y={33} />
            <g transform="rotate(35 39 34)">
              <g className="m-tool">
              <rect x="36" y="24" width="6" height="16" rx="1.5" fill="var(--c-sun, #ffd25a)" stroke={INK} strokeWidth="1.4" />
              <path d="M36 40 L39 44 L42 40 Z" fill={INK} />
            </g>
            </g>
          </>
        )}
        {agent === "writer" && (
          <>
            {/* writer: teardrop body with a quill */}
            <path d="M24 7 Q40 20 40 30 Q40 42 24 42 Q8 42 8 30 Q8 20 24 7 Z" fill="var(--agent)" />
            <path className="m-tool" d="M33 4 Q44 10 36 22 L33 20 Q38 12 33 4 Z" fill="#fff" stroke={INK} strokeWidth="1.2" />
            <Eyes mood={mood} x1={18} x2={30} y={27} />
            <Mouth mood={mood} y={35} />
          </>
        )}
        {(agent === "reviewer" || agent === "critic") && (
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

/** A crew side by side, slightly overlapping. One `mood` sets them all. */
export function Crew({ size = 24, moods, mood, mode = "code" }: { size?: number; moods?: Partial<Record<MascotAgent, Mood>>; mood?: Mood; mode?: Mode }) {
  return (
    <span className="crew-mascots" aria-hidden>
      {CREWS[mode].map((a) => (
        <Mascot key={a} agent={a} size={size} mood={mood ?? moods?.[a]} />
      ))}
    </span>
  );
}
