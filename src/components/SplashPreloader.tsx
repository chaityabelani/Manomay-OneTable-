"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ManomayLoadingScreen } from "@/components/ManomayLoadingScreen";

const SPLASH_KEY = "manomay-splash-shown-v1";

export function SplashPreloader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    if (pathname.startsWith("/admin") || pathname.startsWith("/login/admin")) {
      return;
    }
    try {
      if (window.sessionStorage.getItem(SPLASH_KEY)) {
        return;
      }
      window.sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      return;
    }

    setVisible(true);
    const fadeTimer = setTimeout(() => setFadingOut(true), 850);
    const hideTimer = setTimeout(() => setVisible(false), 1120);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <ManomayLoadingScreen
      fadingOut={fadingOut}
      onSkip={() => {
        setFadingOut(true);
        setTimeout(() => setVisible(false), 200);
      }}
    />
  );
}
