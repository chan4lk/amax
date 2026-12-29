"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { announce } from "@amax/ui";

export function useRouteFocus() {
  const pathname = usePathname();
  // 205 verify: the path the focus last ran for, not a "first run" flag. React runs effects twice on mount in
  // development, so a flag let the second run add tabindex to a server-rendered heading that a Suspense boundary
  // (LoadSafe) hadn't hydrated yet: a hydration mismatch on every full load of such a page. A path that hasn't
  // changed is never a route change.
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const heading = document.querySelector<HTMLElement>("main h1");
    if (!heading) return;
    heading.tabIndex = -1;
    // A person working in chat stays there when chat moves the page (a re-tagged release's new URL):
    // taking focus would drop what they type next on the page (059 AC-7). The screen is still announced.
    if (!document.activeElement?.closest("#chat")) heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    announce(`${heading.textContent ?? ""} screen`);
  }, [pathname]);
  return pathname;
}
