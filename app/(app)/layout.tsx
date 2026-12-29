"use client";

import React from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { BottomNav } from "@/components/layout/BottomNav";
import { Fab } from "@/components/layout/Fab";
import { notifyDataChanged } from "@/store/useDataRefresh";
import { useQuickAdd } from "@/store/useQuickAdd";
import { syncPush } from "@/utils/push-client";
import { QuickTransactionModal } from "@/components/financas/QuickTransactionModal";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const quickAdd = useQuickAdd();

  React.useEffect(() => {
    void syncPush();
  }, []);

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Sidebar Desktop */}
      <React.Suspense fallback={<aside className="hidden lg:block w-64 bg-surface" />}>
        <Sidebar />
      </React.Suspense>

      {/* Área Principal de Conteúdo */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 [--gutter:1rem] px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-8 pb-28 lg:pb-24 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Botão Flutuante Desktop */}
      <Fab onClick={() => quickAdd.open()} />

      {/* Navegação Inferior Mobile */}
      <React.Suspense fallback={null}>
        <BottomNav onQuickAdd={() => quickAdd.open()} />
      </React.Suspense>

      {/* Modal Global de Novo Lançamento */}
      <QuickTransactionModal
        isOpen={quickAdd.isOpen}
        initialDate={quickAdd.date}
        onClose={quickAdd.close}
        onSuccess={notifyDataChanged}
      />
    </div>
  );
}
