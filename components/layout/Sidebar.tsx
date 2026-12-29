"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { Logo } from "./Logo";
import { NAV, isActivePath, type NavItem } from "./navigation";
import { PrivacyToggle } from "./PrivacyToggle";
import { ThemeToggle } from "./ThemeToggle";
import { useLogout } from "./useLogout";

const GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "Meu", items: [NAV.home, NAV.finances, NAV.calendar, NAV.accounts, NAV.cards, NAV.goals] },
  { title: "Nosso", items: [NAV.wedding, NAV.company] },
];

function SidebarLink({ item, isActive }: { item: NavItem; isActive: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={isActive ? "page" : undefined}
      className={`flex items-center gap-3 min-h-11 px-3 rounded-xl text-sm transition-colors ${
        isActive ? "bg-navy text-aurora dark:bg-card font-semibold" : "text-muted hover:text-foreground hover:bg-background"
      }`}
    >
      <Icon className={`w-5 h-5 ${isActive ? "text-naples" : ""}`} />
      {item.name}
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const logout = useLogout();

  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 h-screen sticky top-0 bg-surface border-r border-border">
      <div className="h-20 flex items-center px-6">
        <Logo size="md" />
      </div>

      <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 space-y-6">
        {GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-1.5 text-sm text-muted">{group.title}</p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <SidebarLink key={item.href} item={item} isActive={isActivePath(pathname, item.href)} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-border space-y-3">
        <SidebarLink item={NAV.settings} isActive={isActivePath(pathname, NAV.settings.href)} />
        <div className="flex items-center gap-1.5 pl-3">
          <p className="flex-1 min-w-0 text-sm font-medium truncate">{session?.user?.name}</p>
          <PrivacyToggle />
          <ThemeToggle />
          <button
            type="button"
            onClick={logout}
            aria-label="Sair da conta"
            title="Sair da conta"
            className="w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-expense"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
