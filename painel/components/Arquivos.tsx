"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { linkArquivo, registrarArquivo } from "@/app/(painel)/clientes/acoes";

function nomeSeguro(nome: string) {
  return nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_");
}

/** Área de arrastar e soltar arquivos (ou tocar para escolher). */
export function EnviarArquivos({ trabalhoId, clienteId, grupo }: { trabalhoId: string; clienteId: string; grupo: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const [status, setStatus] = useState("");

  async function enviar(lista: FileList | null) {
    if (!lista?.length) return;
    const supabase = supabaseNavegador();
    for (const [i, arq] of Array.from(lista).entries()) {
      setStatus(`Enviando ${i + 1} de ${lista.length}: ${arq.name}`);
      const caminho = `${clienteId}/${trabalhoId}/${grupo}/${Date.now()}-${nomeSeguro(arq.name)}`;
      const { error } = await supabase.storage.from("arquivos").upload(caminho, arq, { contentType: arq.type });
      if (error) {
        setStatus(`Não deu para enviar ${arq.name}. Tente de novo.`);
        return;
      }
      await registrarArquivo({
        trabalho_id: trabalhoId, cliente_id: clienteId, grupo, nome_arquivo: arq.name,
        tipo_mime: arq.type, tamanho: arq.size, caminho_storage: caminho,
      });
    }
    setStatus("");
    router.refresh();
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
      onDragLeave={() => setArrastando(false)}
      onDrop={(e) => { e.preventDefault(); setArrastando(false); enviar(e.dataTransfer.files); }}
      onClick={() => input.current?.click()}
      className={`cursor-pointer rounded-xl border-2 border-dashed p-3 text-center text-sm ${arrastando ? "border-marca bg-marca-clara" : "border-stone-300 text-stone-500"}`}
    >
      <input ref={input} type="file" multiple hidden onChange={(e) => enviar(e.target.files)} />
      {status || "Arraste arquivos aqui ou toque para escolher"}
    </div>
  );
}

export function AbrirArquivo({ caminho, nome, mime }: { caminho: string; nome: string; mime: string | null }) {
  const [preview, setPreview] = useState<string | null>(null);
  const ehPdf = mime === "application/pdf" || nome.toLowerCase().endsWith(".pdf");
  return (
    <>
      <div className="flex shrink-0 gap-3 text-sm font-medium">
        {ehPdf && (
          <button type="button" className="text-marca" onClick={async () => setPreview(preview ? null : await linkArquivo(caminho))}>
            {preview ? "Fechar" : "Ver"}
          </button>
        )}
        <button
          type="button"
          className="text-marca"
          onClick={async () => {
            const url = await linkArquivo(caminho, true);
            if (url) window.location.href = url;
          }}
        >
          Baixar
        </button>
      </div>
      {preview && <iframe src={preview} title={nome} className="mt-2 h-[70vh] w-full basis-full rounded-xl border" />}
    </>
  );
}
