"use client";

import React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useIsClient } from "@/store/useIsClient";
import { IconToggle } from "./IconToggle";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = useIsClient() && resolvedTheme === "dark";
  const label = isDark ? "Usar tema claro" : "Usar tema escuro";
  return (
    <IconToggle onClick={() => setTheme(isDark ? "light" : "dark")} aria-label={label} title={label}>
      {isDark ? <Sun className="w-5 h-5 text-muted" /> : <Moon className="w-5 h-5 text-muted" />}
    </IconToggle>
  );
}
