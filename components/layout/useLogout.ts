"use client";

import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { disablePush } from "@/utils/push-client";

export function useLogout() {
  const router = useRouter();
  return async () => {
    // Sem isto, o aparelho seguiria recebendo as contas de quem saiu
    await disablePush().catch(console.error);
    await signOut();
    router.push("/login");
    router.refresh();
  };
}
