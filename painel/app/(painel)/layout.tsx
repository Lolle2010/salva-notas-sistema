import { Navegacao } from "@/components/Navegacao";

export default function LayoutPainel({ children }: { children: React.ReactNode }) {
  return (
    <div className="md:pl-60">
      <Navegacao />
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">{children}</main>
    </div>
  );
}
