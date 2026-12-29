import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};

/** false no servidor e na primeira renderização; true depois. Para o que depende do navegador. */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribeNever, () => true, () => false);
}
