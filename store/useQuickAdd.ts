import { create } from "zustand";

interface QuickAddState {
  isOpen: boolean;
  /** Dia já escolhido (vindo do calendário). null = hoje */
  date: string | null;
  open: (date?: string) => void;
  close: () => void;
}

/** Abre o formulário de lançamento de qualquer tela. */
export const useQuickAdd = create<QuickAddState>()((set) => ({
  isOpen: false,
  date: null,
  open: (date) => set({ isOpen: true, date: date ?? null }),
  close: () => set({ isOpen: false }),
}));
