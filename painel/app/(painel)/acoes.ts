"use server";
import { revalidatePath } from "next/cache";
import { supabaseServidor } from "@/lib/supabase/server";

export async function resolverPendencia(id: string) {
  const supabase = await supabaseServidor();
  await supabase.from("pendencias_carolle").update({ resolvida: true }).eq("id", id);
  revalidatePath("/");
}

export async function mudarRascunho(id: string, status: "aprovado" | "descartado", texto?: string) {
  const supabase = await supabaseServidor();
  const dados: Record<string, string> = { status };
  if (texto !== undefined) {
    dados.texto = texto;
    dados.status = "editado";
  }
  await supabase.from("rascunhos").update(dados).eq("id", id);
  revalidatePath("/");
}

export async function marcarEntregaFeita(id: string) {
  const supabase = await supabaseServidor();
  await supabase.from("entregas").update({ status: "entregue", entregue_em: new Date().toISOString() }).eq("id", id);
  revalidatePath("/");
  revalidatePath("/agenda");
}
