import Link from "next/link";
import { ITENS as ITENS_MENU } from "@/lib/menu";
import { Titulo } from "@/components/ui";

export default function Mais() {
  return (
    <>
      <Titulo>Mais</Titulo>
      <div className="cartao divide-y divide-stone-100 p-0">
        {ITENS_MENU.map((i) => (
          <Link key={i.href} href={i.href} className="flex items-center gap-3 px-4 py-3.5 text-base">
            <span aria-hidden>{i.icone}</span>
            {i.rotulo}
          </Link>
        ))}
        <form action="/sair" method="post">
          <button className="w-full px-4 py-3.5 text-left text-base text-rose-700">Sair</button>
        </form>
      </div>
    </>
  );
}
