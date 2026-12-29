"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { signIn } from "@/lib/auth-client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const result = await signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(
          result.error.status === 429
            ? "Muitas tentativas. Espere um minuto e tente de novo."
            : result.error.status && result.error.status >= 500
              ? "O servidor não respondeu. Tente de novo em instantes."
              : "E-mail ou senha incorretos."
        );
        setIsLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Sem conexão com o servidor. Confira a internet e tente de novo.");
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-dvh flex flex-col bg-navy dark:bg-background">
      <div className="flex-1 min-h-40 flex items-center justify-center text-alice">
        <Logo size="lg" withLink={false} className="!text-alice" />
      </div>
      <div className="w-full sm:max-w-md sm:mx-auto sm:mb-[18dvh] bg-surface text-foreground rounded-t-2xl sm:rounded-card border border-border px-6 pt-7 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <h1 className="text-2xl">Entrar</h1>
        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <Input
            id="login-email"
            label="E-mail"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            id="login-password"
            label="Senha"
            type={isPasswordVisible ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            rightAddon={
              <button
                type="button"
                onClick={() => setIsPasswordVisible((v) => !v)}
                aria-label={isPasswordVisible ? "Esconder senha" : "Mostrar senha"}
                className="-mr-3 w-11 h-11 flex items-center justify-center rounded-xl hover:text-foreground"
              >
                {isPasswordVisible ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            }
          />
          {error && (
            <p role="alert" className="text-sm text-expense">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" isLoading={isLoading}>
            Entrar
          </Button>
        </form>
      </div>
    </main>
  );
}
