import React from "react";
import {
  Car,
  Gift,
  GraduationCap,
  Heart,
  Home,
  Laptop,
  Plane,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { softenColor } from "@/components/ui/CategoryIcon";

export const GOAL_ICONS = [
  { name: "Target", icon: Target, label: "Geral" },
  { name: "ShieldCheck", icon: ShieldCheck, label: "Reserva" },
  { name: "Plane", icon: Plane, label: "Viagem" },
  { name: "Home", icon: Home, label: "Casa" },
  { name: "Car", icon: Car, label: "Carro" },
  { name: "TrendingUp", icon: TrendingUp, label: "Investimento" },
  { name: "GraduationCap", icon: GraduationCap, label: "Estudos" },
  { name: "Laptop", icon: Laptop, label: "Eletrônicos" },
  { name: "Heart", icon: Heart, label: "Casamento" },
  { name: "Sparkles", icon: Sparkles, label: "Sonho" },
  { name: "Gift", icon: Gift, label: "Presente" },
  { name: "Trophy", icon: Trophy, label: "Conquista" },
];

export function GoalIcon({ name, color, className = "w-5 h-5" }: { name: string; color?: string; className?: string }) {
  const Icon = GOAL_ICONS.find((i) => i.name === name)?.icon ?? Target;
  return <Icon className={`shrink-0 ${className}`} style={color ? { color: softenColor(color) } : undefined} aria-hidden="true" />;
}
