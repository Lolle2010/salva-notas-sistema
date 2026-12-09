"use client";
import { useActionState } from "react";

type Acao = (estado: { erro?: string } | undefined, f: FormData) => Promise<{ erro?: string } | undefined>;

/** Formulário que mostra "Salvo!" ou a mensagem de erro em português. */
export function Formulario({ acao, children, botao = "Salvar", className = "space-y-4" }: { acao: Acao; children: React.ReactNode; botao?: string; className?: string }) {
  const [estado, enviar, enviando] = useActionState(acao, undefined);
  return (
    <form action={enviar} className={className}>
      {children}
      {estado?.erro && <p className="rounded-lg bg-rose-50 p-2 text-sm text-rose-700">{estado.erro}</p>}
      {estado && !estado.erro && !enviando && <p className="rounded-lg bg-emerald-50 p-2 text-sm text-emerald-700">Salvo!</p>}
      <button className="botao w-full sm:w-auto" disabled={enviando}>{enviando ? "Salvando…" : botao}</button>
    </form>
  );
}
