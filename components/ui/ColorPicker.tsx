"use client";

import React from "react";
import { Check } from "lucide-react";

export interface ColorOption {
  name: string;
  hex: string;
}

export interface ColorPickerProps {
  label: string;
  options: ColorOption[];
  value: string;
  onChange: (hex: string) => void;
}

export function ColorPicker({ label, options, value, onChange }: ColorPickerProps) {
  // Uma cor salva antes que não está mais na lista continua aparecendo como escolhida
  const isKnown = options.some((o) => o.hex.toLowerCase() === value.toLowerCase());
  const colors = isKnown ? options : [{ name: "Cor atual", hex: value }, ...options];

  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium mb-1.5">{label}</legend>
      <div className="flex flex-wrap gap-1 -ml-1.5">
        {colors.map((color) => {
          const isSelected = color.hex.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={color.hex}
              type="button"
              aria-pressed={isSelected}
              aria-label={color.name}
              onClick={() => onChange(color.hex)}
              className="w-11 h-11 flex items-center justify-center rounded-xl"
            >
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center text-white ring-offset-2 ring-offset-surface ${
                  isSelected ? "ring-2 ring-foreground" : "ring-1 ring-border"
                }`}
                style={{ backgroundColor: color.hex }}
              >
                {isSelected && <Check className="w-4 h-4 stroke-[3] drop-shadow" />}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
