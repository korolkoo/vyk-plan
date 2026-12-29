"use client";

import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";

export function useLogout() {
  const router = useRouter();
  return async () => {
    await signOut();
    router.push("/login");
    router.refresh();
  };
}
