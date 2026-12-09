import Link from "next/link";
import { COR_STATUS, STATUS } from "@/lib/rotulos";

export function Titulo({ children, acao }: { children: React.ReactNode; acao?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight">{children}</h1>
      {acao}
    </div>
  );
}

export function Secao({ titulo, children, extra, vazio }: { titulo: string; children?: React.ReactNode; extra?: React.ReactNode; vazio?: string }) {
  const temConteudo = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <section className="cartao">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{titulo}</h2>
        {extra}
      </div>
      {temConteudo ? children : <p className="text-sm text-stone-500">{vazio ?? "Nada por aqui."}</p>}
    </section>
  );
}

export function SeloStatus({ status }: { status: string }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${COR_STATUS[status] ?? "bg-stone-100"}`}>
      {STATUS[status] ?? status}
    </span>
  );
}

export function Selo({ children, cor = "bg-stone-100 text-stone-700" }: { children: React.ReactNode; cor?: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${cor}`}>{children}</span>;
}

export function LinhaLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 hover:bg-stone-50">
      {children}
    </Link>
  );
}

export function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: React.ReactNode; detalhe?: React.ReactNode }) {
  return (
    <div className="cartao">
      <p className="text-sm text-stone-500">{rotulo}</p>
      <p className="mt-1 text-2xl font-bold">{valor}</p>
      {detalhe && <p className="mt-1 text-sm text-stone-600">{detalhe}</p>}
    </div>
  );
}

export function Barra({ pct }: { pct: number }) {
  const p = Math.max(0, Math.min(100, pct));
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
      <div className="h-full rounded-full bg-marca" style={{ width: `${p}%` }} />
    </div>
  );
}
