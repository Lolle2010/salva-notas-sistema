"use server";
import { revalidatePath } from "next/cache";
import { supabaseServidor } from "@/lib/supabase/server";

export async function criarTarefa(f: FormData) {
  const titulo = String(f.get("titulo") ?? "").trim();
  if (!titulo) return;
  const supabase = await supabaseServidor();
  await supabase.from("tarefas").insert({
    titulo,
    area: String(f.get("area") || "trabalho"),
    data: String(f.get("data") || "") || null,
    hora: String(f.get("hora") || "") || null,
  });
  revalidatePath("/tarefas");
}

export async function alternarTarefa(id: string, feito: boolean) {
  const supabase = await supabaseServidor();
  await supabase.from("tarefas").update({ feito }).eq("id", id);
  revalidatePath("/tarefas");
}

export async function apagarTarefa(id: string) {
  const supabase = await supabaseServidor();
  await supabase.from("tarefas").delete().eq("id", id);
  revalidatePath("/tarefas");
}
