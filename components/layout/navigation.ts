import {
  CalendarDays,
  CreditCard,
  Gem,
  Landmark,
  LayoutDashboard,
  ReceiptText,
  Rocket,
  Settings,
  Target,
} from "lucide-react";

export interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV = {
  home: { name: "Início", href: "/", icon: LayoutDashboard },
  finances: { name: "Finanças", href: "/financas", icon: ReceiptText },
  calendar: { name: "Calendário", href: "/calendario", icon: CalendarDays },
  accounts: { name: "Contas", href: "/contas", icon: Landmark },
  cards: { name: "Cartões", href: "/cartoes", icon: CreditCard },
  goals: { name: "Metas", href: "/metas", icon: Target },
  wedding: { name: "Casamento", href: "/casamento", icon: Gem },
  company: { name: "Empresa vyk", href: "/empresa", icon: Rocket },
  settings: { name: "Configurações", href: "/configuracoes", icon: Settings },
} satisfies Record<string, NavItem>;

export function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
