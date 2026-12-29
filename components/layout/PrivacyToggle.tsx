"use client";

import React from "react";
import { Eye, EyeOff } from "lucide-react";
import { useIsClient } from "@/store/useIsClient";
import { usePrivacyStore } from "@/store/usePrivacyStore";
import { IconToggle } from "./IconToggle";

export function PrivacyToggle() {
  const { isPrivate, togglePrivacy } = usePrivacyStore();
  const isHidden = useIsClient() && isPrivate;
  const label = isHidden ? "Mostrar valores" : "Esconder valores";
  return (
    <IconToggle onClick={togglePrivacy} aria-label={label} title={label}>
      {isHidden ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5 text-muted" />}
    </IconToggle>
  );
}
