"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import toast from "react-hot-toast";
import { LogOut, Plus, Trash2 } from "lucide-react";
import { deleteCategoryAction, getCategoriesAction } from "@/actions/categorias";
import { CategoryModal } from "@/components/configuracoes/CategoryModal";
import { PushSwitch } from "@/components/configuracoes/PushSwitch";
import { useLogout } from "@/components/layout/useLogout";
import { Button } from "@/components/ui/Button";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList } from "@/components/ui/EntryRow";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Switch } from "@/components/ui/Switch";
import { useSession } from "@/lib/auth-client";
import { useIsClient } from "@/store/useIsClient";
import { usePrivacyStore } from "@/store/usePrivacyStore";
import { getErrorMessage } from "@/utils/errors";
import type { Category, CategoryKind } from "@/types/types";

type Theme = "light" | "dark" | "system";

export default function ConfiguracoesPage() {
  const { data: session } = useSession();
  const { theme, setTheme } = useTheme();
  const { isPrivate, togglePrivacy } = usePrivacyStore();
  const isClient = useIsClient();
  const logout = useLogout();

  const [categories, setCategories] = useState<Category[] | null>(null);
  const [kind, setKind] = useState<CategoryKind>("expense");
  const [isCreating, setIsCreating] = useState(false);
  const [toDelete, setToDelete] = useState<Category | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      setCategories(await getCategoriesAction());
    } catch (err: unknown) {
      setCategories((current) => current ?? []);
      toast.error(getErrorMessage(err, "Não foi possível carregar as categorias"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadCategories();
  }, [loadCategories]);

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteCategoryAction(toDelete.id);
      toast.success("Categoria excluída");
      await loadCategories();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível excluir. Tente de novo."));
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader title="Configurações" />

      <Section title="Aparência">
        <div className="rounded-card border border-border bg-surface p-4 space-y-4">
          <Segmented<Theme>
            label="Tema"
            options={[
              { value: "light", label: "Claro" },
              { value: "dark", label: "Escuro" },
              { value: "system", label: "Do celular" },
            ]}
            value={isClient ? ((theme as Theme) ?? "system") : "system"}
            onChange={setTheme}
          />
          <Switch
            label="Esconder valores"
            description="Troca os números por pontos em todas as telas."
            checked={isClient && isPrivate}
            onChange={togglePrivacy}
          />
        </div>
      </Section>

      <Section title="Avisos">
        <div className="rounded-card border border-border bg-surface p-4">
          <PushSwitch />
        </div>
      </Section>

      <Section
        title="Categorias"
        action={
          <Button variant="ghost" onClick={() => setIsCreating(true)}>
            <Plus className="w-4 h-4" />
            Nova
          </Button>
        }
      >
        <Segmented<CategoryKind>
          label="Tipo de categoria"
          options={[
            { value: "expense", label: "Gastos" },
            { value: "income", label: "Ganhos" },
          ]}
          value={kind}
          onChange={setKind}
        />
        {!categories ? (
          <ListSkeleton rows={5} />
        ) : (
          <EntryList>
            {categories
              .filter((c) => c.kind === kind)
              .map((c) => (
                <li key={c.id} className="flex items-center gap-3 min-h-13 pl-4 pr-1.5">
                  <CategoryIcon icon={c.icon} color={c.color} className="w-5 h-5" />
                  <span className="flex-1 min-w-0 text-sm">
                    <span className="block truncate">{c.name}</span>
                    {c.systemKey === "wedding" && (
                      <span className="block text-xs text-muted">Entra na reserva do casamento</span>
                    )}
                  </span>
                  {/* As padrão são dos dois; só dá para excluir as que a pessoa criou */}
                  {c.userId !== null && (
                    <button
                      type="button"
                      onClick={() => setToDelete(c)}
                      aria-label={`Excluir ${c.name}`}
                      className="w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-expense"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </li>
              ))}
          </EntryList>
        )}
      </Section>

      <Section title="Conta">
        <div className="rounded-card border border-border bg-surface p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{session?.user?.name}</p>
            <p className="text-sm text-muted truncate">{session?.user?.email}</p>
          </div>
          <Button variant="secondary" onClick={logout}>
            <LogOut className="w-4 h-4" />
            Sair
          </Button>
        </div>
      </Section>

      <CategoryModal isOpen={isCreating} onClose={() => setIsCreating(false)} onSuccess={loadCategories} />
      <ConfirmModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
        title="Excluir categoria?"
        description={`Os lançamentos de "${toDelete?.name}" continuam, mas ficam sem categoria.`}
        confirmText="Excluir"
      />
    </div>
  );
}
