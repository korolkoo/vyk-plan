import { useEffect } from "react";
import { create } from "zustand";

/** Avisa as telas abertas que um lançamento foi salvo fora delas (botão "+"). */
const useDataRefreshStore = create<{ version: number; notify: () => void }>()((set) => ({
  version: 0,
  notify: () => set((state) => ({ version: state.version + 1 })),
}));

export const notifyDataChanged = () => useDataRefreshStore.getState().notify();

/** Executa o callback sempre que os dados mudarem enquanto a tela estiver aberta. */
export function useOnDataRefresh(callback: () => unknown) {
  useEffect(
    () => useDataRefreshStore.subscribe(() => void callback()),
    [callback]
  );
}
