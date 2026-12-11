import type { CSSProperties, ReactNode } from "react";
import { CheckFat } from "@phosphor-icons/react/dist/ssr";
import type { Paper } from "./data";

export function Flyer({
  paper = "bond",
  tilt = 0,
  paste = true,
  className = "",
  index,
  children,
  as: Tag = "div",
}: {
  paper?: Paper | "rani" | "ink";
  tilt?: number;
  paste?: boolean;
  className?: string;
  index?: number;
  children: ReactNode;
  as?: "div" | "article" | "section";
}) {
  const style = { "--tilt": `${tilt}deg`, ...(index !== undefined ? { "--i": index } : {}) } as CSSProperties;
  return (
    <Tag
      data-paper={paper}
      className={`flyer ${paste ? "flyer-paste" : ""} ${index !== undefined ? "paste-in" : ""} ${className}`}
      style={style}
    >
      {children}
    </Tag>
  );
}

export function Stamp({ children, tone }: { children: ReactNode; tone?: "ink" }) {
  return (
    <span className="fw-stamp" data-tone={tone}>
      <CheckFat weight="fill" size={13} aria-hidden />
      {children}
    </span>
  );
}

export function SampleTag() {
  return (
    <span className="fw-label inline-block bg-[var(--ink)] px-1.5 py-1 text-[0.7rem] text-white">
      Sample
    </span>
  );
}

export function Sheen() {
  return <span aria-hidden className="sheen-sweep" />;
}
