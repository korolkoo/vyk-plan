"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useSession } from "@/lib/auth-client";
import { NAV, isActivePath, type NavItem } from "./navigation";
import { PrivacyToggle } from "./PrivacyToggle";
import { ThemeToggle } from "./ThemeToggle";
import { useLogout } from "./useLogout";

const MORE_ITEMS: NavItem[] = [NAV.wedding, NAV.company, NAV.accounts, NAV.cards, NAV.goals, NAV.settings];

const tabClass = (isActive: boolean) =>
  `w-full h-full flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
    isActive ? "text-foreground dark:text-naples font-semibold" : "text-muted"
  }`;

function Tab({ item, isActive }: { item: NavItem; isActive: boolean }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} aria-current={isActive ? "page" : undefined} className={tabClass(isActive)}>
      <Icon className="w-5 h-5" />
      {item.name}
    </Link>
  );
}

export function BottomNav({ onQuickAdd }: { onQuickAdd: () => void }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const logout = useLogout();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const isActive = (item: NavItem) => isActivePath(pathname, item.href);

  return (
    <>
      <nav
        aria-label="Principal"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-border pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-[4.5rem] max-w-lg mx-auto px-2">
          <Tab item={NAV.home} isActive={isActive(NAV.home)} />
          <Tab item={NAV.finances} isActive={isActive(NAV.finances)} />
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label="Novo lançamento"
            className="justify-self-center w-12 h-12 rounded-xl bg-accent text-accent-foreground active:scale-95 flex items-center justify-center transition-transform"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
          <Tab item={NAV.calendar} isActive={isActive(NAV.calendar)} />
          <button
            type="button"
            onClick={() => setIsMoreOpen(true)}
            aria-haspopup="dialog"
            className={tabClass(MORE_ITEMS.some(isActive))}
          >
            <Menu className="w-5 h-5" />
            Mais
          </button>
        </div>
      </nav>

      <Modal isOpen={isMoreOpen} onClose={() => setIsMoreOpen(false)} title={session?.user?.name ?? "Mais"}>
        <div className="grid grid-cols-2 gap-2">
          {MORE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMoreOpen(false)}
                aria-current={isActive(item) ? "page" : undefined}
                className={`flex items-center gap-3 min-h-14 px-3.5 rounded-xl border bg-background text-sm font-medium transition-colors ${
                  isActive(item) ? "border-accent" : "border-border hover:border-ring"
                }`}
              >
                <Icon className="w-5 h-5 text-muted" />
                {item.name}
              </Link>
            );
          })}
        </div>
        <div className="mt-4 pt-4 border-t border-border flex items-center gap-2">
          <PrivacyToggle />
          <ThemeToggle />
          <button
            type="button"
            onClick={logout}
            className="ml-auto min-h-11 inline-flex items-center gap-2 px-3 rounded-xl text-sm text-muted hover:text-expense"
          >
            <LogOut className="w-5 h-5" />
            Sair
          </button>
        </div>
      </Modal>
    </>
  );
}
