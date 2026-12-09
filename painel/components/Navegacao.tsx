"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ITENS } from "@/lib/menu";


// No celular, a barra de baixo mostra os 5 principais; o resto fica em "Mais".
const PRINCIPAIS = ["/", "/clientes", "/agenda", "/financeiro"];

function ativo(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

export function Navegacao() {
  const path = usePathname();
  const maisAtivo = !PRINCIPAIS.some((h) => ativo(path, h));
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-stone-200 bg-white p-4 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-marca text-sm font-bold text-white">SN</div>
          <span className="text-lg font-bold">Salva-Notas</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {ITENS.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium ${ativo(path, i.href) ? "bg-marca-clara text-marca-escura" : "text-stone-700 hover:bg-stone-100"}`}
            >
              <span aria-hidden>{i.icone}</span>
              {i.rotulo}
            </Link>
          ))}
        </nav>
        <form action="/sair" method="post">
          <button className="w-full rounded-xl px-3 py-2 text-left text-sm text-stone-500 hover:bg-stone-100">Sair</button>
        </form>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {ITENS.filter((i) => PRINCIPAIS.includes(i.href)).map((i) => (
          <Link key={i.href} href={i.href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${ativo(path, i.href) ? "text-marca" : "text-stone-500"}`}>
            <span className="text-lg" aria-hidden>{i.icone}</span>
            {i.rotulo}
          </Link>
        ))}
        <Link href="/mais" className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${maisAtivo ? "text-marca" : "text-stone-500"}`}>
          <span className="text-lg" aria-hidden>☰</span>
          Mais
        </Link>
      </nav>
    </>
  );
}

