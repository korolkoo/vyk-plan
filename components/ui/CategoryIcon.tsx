import React from "react";
import {
  Briefcase,
  Car,
  Gem,
  GraduationCap,
  HeartPulse,
  Home,
  Popcorn,
  Repeat,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
} from "lucide-react";

const ICONS: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  Briefcase,
  Car,
  Gem,
  GraduationCap,
  HeartPulse,
  Home,
  Popcorn,
  Repeat,
  ShoppingCart,
  Sparkles,
  TrendingUp,
};

/** Aproxima a cor do texto do tema, para ícones escuros não sumirem no fundo escuro (e vice-versa) */
export const softenColor = (color: string) => `color-mix(in oklab, ${color} 72%, var(--foreground))`;

export function CategoryIcon({
  icon,
  color,
  className = "w-4 h-4",
}: {
  icon: string;
  /** Sem cor, usa a do texto em volta */
  color?: string;
  className?: string;
}) {
  const Icon = ICONS[icon] ?? Tag;
  return <Icon className={`shrink-0 ${className}`} style={color ? { color: softenColor(color) } : undefined} aria-hidden="true" />;
}
