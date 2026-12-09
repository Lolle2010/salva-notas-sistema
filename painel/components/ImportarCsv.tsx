"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { importarLeads, type LinhaCsv } from "@/app/(painel)/leads/acoes";

// Nomes de coluna aceitos (a planilha do Muse pode vir com acento ou espaço).
const COLUNAS: Record<string, string> = {
  prioridade: "prioridade", lead: "lead", "@": "lead", perfil: "lead", usuario: "lead", canal: "canal", rede: "canal",
  "rede social": "canal", "data da banca": "data_banca", "data banca": "data_banca", data_banca: "data_banca", banca: "data_banca",
  sinal: "sinal", evidencia: "evidencia", link: "evidencia", "angulo de abordagem": "angulo_abordagem", angulo: "angulo_abordagem",
  angulo_abordagem: "angulo_abordagem", abordagem: "angulo_abordagem", status: "status", "proximo passo": "proximo_passo", proximo_passo: "proximo_passo",
};

function normalizar(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[_]+/g, " ").trim();
}

function lerCsv(texto: string): string[][] {
  const sep = (texto.split("\n")[0].match(/;/g)?.length ?? 0) > (texto.split("\n")[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let campo = "", linha: string[] = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) {
      if (ch === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) { linha.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo); campo = "";
      if (linha.some((c) => c.trim())) linhas.push(linha);
      linha = [];
    } else campo += ch;
  }
  linha.push(campo);
  if (linha.some((c) => c.trim())) linhas.push(linha);
  return linhas;
}

export function ImportarCsv() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  async function escolher(arq: File | undefined) {
    if (!arq) return;
    setMsg("Lendo a planilha…");
    const [cab, ...resto] = lerCsv((await arq.text()).replace(/^﻿/, ""));
    const mapa = cab.map((c) => COLUNAS[normalizar(c)] ?? COLUNAS[normalizar(c).replace(/ /g, "_")] ?? null);
    if (!mapa.includes("lead")) {
      setMsg("Não achei a coluna do @ (lead) na planilha. Confira o cabeçalho.");
      return;
    }
    const linhas: LinhaCsv[] = resto.map((l) => Object.fromEntries(mapa.map((k, i) => [k, (l[i] ?? "").trim()]).filter(([k]) => k)));
    const r = await importarLeads(linhas);
    if ("erro" in r && r.erro) setMsg(r.erro);
    else setMsg(`Pronto! ${r.novos} leads novos importados. ${r.repetidos ? `${r.repetidos} já estavam cadastrados e foram ignorados.` : ""}`);
    router.refresh();
  }
  return (
    <div className="cartao">
      <h2 className="mb-1 font-semibold">Importar planilha do Muse</h2>
      <p className="mb-3 text-sm text-stone-600">Envie o arquivo CSV. Leads repetidos (mesmo @ na mesma rede) são ignorados.</p>
      <label className="botao-claro cursor-pointer">
        Escolher arquivo CSV
        <input type="file" accept=".csv,text/csv" hidden onChange={(e) => escolher(e.target.files?.[0])} />
      </label>
      {msg && <p className="mt-3 text-sm">{msg}</p>}
    </div>
  );
}
