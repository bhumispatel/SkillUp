import { cn } from "@/lib/cn";

export type ByteMood = "happy" | "thinking" | "celebrating" | "sad";

/** Byte, SkillUp's robot mascot and tutor. Pure SVG so it scales and themes cleanly. */
export function ByteMascot({
  mood = "happy",
  size = 96,
  className,
}: {
  mood?: ByteMood;
  size?: number;
  className?: string;
}) {
  const eyes =
    mood === "celebrating" ? (
      <>
        <path d="M34 50 l6 -6 l6 6" fill="none" stroke="#1f1a33" strokeWidth="4" strokeLinecap="round" />
        <path d="M58 50 l6 -6 l6 6" fill="none" stroke="#1f1a33" strokeWidth="4" strokeLinecap="round" />
      </>
    ) : mood === "thinking" ? (
      <>
        <circle cx="40" cy="48" r="5" fill="#1f1a33" />
        <path d="M58 48 h12" stroke="#1f1a33" strokeWidth="4" strokeLinecap="round" />
      </>
    ) : (
      <>
        <circle cx="40" cy="48" r="6" fill="#1f1a33" />
        <circle cx="64" cy="48" r="6" fill="#1f1a33" />
        <circle cx="42" cy="46" r="2" fill="#fff" />
        <circle cx="66" cy="46" r="2" fill="#fff" />
      </>
    );

  const mouth =
    mood === "sad" ? (
      <path d="M42 70 q10 -8 20 0" fill="none" stroke="#1f1a33" strokeWidth="4" strokeLinecap="round" />
    ) : mood === "thinking" ? (
      <path d="M44 68 h16" stroke="#1f1a33" strokeWidth="4" strokeLinecap="round" />
    ) : (
      <path
        d="M40 64 q12 12 24 0"
        fill={mood === "celebrating" ? "#1f1a33" : "none"}
        stroke="#1f1a33"
        strokeWidth="4"
        strokeLinecap="round"
      />
    );

  return (
    <svg
      viewBox="0 0 104 112"
      width={size}
      height={size}
      role="img"
      aria-label={`Byte the robot looks ${mood}`}
      className={cn(mood === "celebrating" && "animate-float", className)}
    >
      {/* antenna */}
      <line x1="52" y1="6" x2="52" y2="20" stroke="#7c3aed" strokeWidth="4" strokeLinecap="round" />
      <circle cx="52" cy="6" r="5" fill="#84cc16" />
      {/* head */}
      <rect x="14" y="20" width="76" height="66" rx="22" fill="#a78bfa" />
      <rect x="22" y="30" width="60" height="48" rx="16" fill="#ede9fe" />
      {eyes}
      {mouth}
      {/* cheeks */}
      <circle cx="30" cy="62" r="4" fill="#f9a8d4" opacity="0.8" />
      <circle cx="74" cy="62" r="4" fill="#f9a8d4" opacity="0.8" />
      {/* ears */}
      <rect x="6" y="42" width="10" height="22" rx="5" fill="#7c3aed" />
      <rect x="88" y="42" width="10" height="22" rx="5" fill="#7c3aed" />
      {/* body */}
      <rect x="32" y="88" width="40" height="20" rx="10" fill="#7c3aed" />
      {mood === "celebrating" && (
        <>
          <path d="M8 18 l4 -8 l4 8" fill="none" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
          <path d="M88 14 l6 -6" stroke="#0ea5e9" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
