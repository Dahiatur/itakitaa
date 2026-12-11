"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { IllustrationColors } from "@/lib/illustrations";

const Ctx = createContext<IllustrationColors | null>(null);

/** Set once in the root layout from the published design (D060). */
export function IllustrationColorsProvider({
  value,
  children,
}: {
  value: IllustrationColors;
  children: ReactNode;
}) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useIllustrationColors(): IllustrationColors | null {
  return useContext(Ctx);
}
