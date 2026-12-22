"use client";

import { useEffect, useRef, useState } from "react";
import { announce } from "@amax/ui";
import { choose, greetingFor, type Pair } from "./greetings";

export function useGreeting(active: boolean, name?: string | null) {
  const [pair, setPair] = useState<Pair | null>(null);
  const picked = useRef(false);
  useEffect(() => {
    if (!active || picked.current) return;
    picked.current = true;
    const next = choose(new Date().getHours());
    setPair(next);
    announce(`${greetingFor(next, name).text} ${next.sub}`);
  }, [active, name]);
  return pair ? { ...greetingFor(pair, name), sub: pair.sub } : null;
}
