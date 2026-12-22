"use client";

import React, { useEffect, useState } from "react";
import { ManomayLoadingScreen } from "@/components/ManomayLoadingScreen";

const SPLASH_KEY = "manomay-splash-shown-v1";

export function SplashPreloader() {
  const [visible, setVisible] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(SPLASH_KEY)) {
        return;
      }
      window.sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      return;
    }

    setVisible(true);
    const fadeTimer = setTimeout(() => setFadingOut(true), 1750);
    const hideTimer = setTimeout(() => setVisible(false), 2080);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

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
