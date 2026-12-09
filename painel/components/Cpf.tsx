"use client";
import { useState, useTransition } from "react";
import { useActionState } from "react";
import { salvarCpf, verCpf } from "@/app/(painel)/clientes/acoes";

export function Cpf({ clienteId, mascarado }: { clienteId: string; mascarado: string | null }) {
  const [completo, setCompleto] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);
  const [carregando, iniciar] = useTransition();
  const [estado, enviar] = useActionState(salvarCpf.bind(null, clienteId), undefined);

  if (editando || !mascarado) {
    return (
      <form action={async (f) => { await enviar(f); setEditando(false); setCompleto(null); }} className="flex gap-2">
        <input name="cpf" placeholder="000.000.000-00" inputMode="numeric" className="campo" defaultValue={completo ?? ""} />
        <button className="botao-claro">Salvar</button>
        {estado?.erro && <p className="text-sm text-rose-700">{estado.erro}</p>}
      </form>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-base">{completo ?? mascarado}</span>
      <button
        type="button"
        className="text-sm font-medium text-marca"
        onClick={() => (completo ? setCompleto(null) : iniciar(async () => setCompleto(await verCpf(clienteId))))}
      >
        {carregando ? "…" : completo ? "Esconder" : "Mostrar"}
      </button>
      <button type="button" className="text-sm text-stone-500" onClick={() => iniciar(async () => { setCompleto(await verCpf(clienteId)); setEditando(true); })}>Editar</button>
    </div>
  );
}
