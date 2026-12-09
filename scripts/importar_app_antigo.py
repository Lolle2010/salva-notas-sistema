"""
Importa os dados do app antigo (trab.json e tarefas.json) para o banco novo.

Uso:
  python3 scripts/importar_app_antigo.py PASTA_DADOS SAIDA.sql [PREVIA.json]

Gera um arquivo SQL que roda tudo numa transação só. Pode rodar de novo sem
duplicar nada: cada registro guarda o id antigo em `legado_id`.
"""
import json
import re
import sys
import uuid
from collections import OrderedDict

NS = uuid.UUID("5a1a0000-0000-4000-8000-000000000001")  # gera ids estáveis


def uid(*partes):
    return str(uuid.uuid5(NS, "|".join(partes)))


def q(v):
    """Valor em SQL."""
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(v)
    if isinstance(v, list):
        return "array[" + ",".join(q(x) for x in v) + "]::text[]" if v else "'{}'::text[]"
    return "'" + str(v).replace("'", "''") + "'"


# ------------------------------------------------------------------ telefones
def para_e164(txt):
    d = re.sub(r"\D", "", txt)
    if not d:
        return None
    if d.startswith("55") and len(d) in (12, 13):
        return "+" + d
    if len(d) in (10, 11):
        return "+55" + d
    return None


def telefones(contato):
    nums = []
    for intl in re.findall(r"\+\d[\d\s-]{7,16}\d", contato or ""):  # número de outro país
        d = "+" + re.sub(r"\D", "", intl)
        if d not in nums:
            nums.append(d)
    contato = re.sub(r"\+\d[\d\s-]{7,16}\d", "", contato or "")
    achados = re.findall(r"\(?\d{2}\)?\s?\d{4,5}[-\s]?\d{4}", contato)
    for a in achados:
        e = para_e164(a)
        if e and e not in nums:
            nums.append(e)
    return nums


# ------------------------------------------------------------------ curso
FACULDADE = re.compile(
    r"\b(centro universit\w*|universidade|faculdade|instituto|anhanguera|est[aá]cio|faap|fama|"
    r"uf[a-z]{1,3}|ifes|fps|must university|belas artes|unama|s[aã]o judas|anhembi|"
    r"uni\w*|uneb|unipê|uj)\b",
    re.I,
)
ESTADOS = {"acre", "alagoas", "amapá", "amazonas", "bahia", "ceará", "distrito federal", "espírito santo",
           "goiás", "maranhão", "mato grosso", "mato grosso do sul", "minas gerais", "pará", "paraíba",
           "paraná", "pernambuco", "piauí", "rio de janeiro", "rio grande do norte", "rio grande do sul",
           "rondônia", "roraima", "santa catarina", "são paulo", "sergipe", "tocantins"}


def dividir_virgulas(s):
    """Divide por vírgula, mas não dentro de parênteses."""
    partes, nivel, atual = [], 0, ""
    for ch in s:
        nivel += ch == "("
        nivel -= ch == ")"
        if ch == "," and nivel == 0:
            partes.append(atual.strip())
            atual = ""
        else:
            atual += ch
    partes.append(atual.strip())
    return [p for p in partes if p]
CIDADE_UF = re.compile(r"([A-ZÀ-Úa-zà-ú' ]+/[A-Z]{2})")


def separar_curso(txt):
    """Separa curso, faculdade, cidade, orientador e tema quando vêm juntos."""
    r = {"curso": None, "faculdade": None, "cidade_uf": None, "orientador": None,
         "titulo_tema": None, "sobras": []}
    if not txt:
        return r
    txt = re.sub(r"\b(Profa|Prof|Dra|Dr)\.(ª)?\s", r"\1 ", txt)  # "Dra. Silvana" não é fim de frase
    partes = [p.strip(" .") for p in re.split(r" · |\. (?=[A-Z])", txt) if p.strip(" .")]
    for p in partes:
        low = p.lower()
        m = re.search(r"orientador[a]?\s+(?:(?:profa|prof|dra|dr)\.?ª?\s+)*(.+)", p, re.I)
        if m:
            r["orientador"] = m.group(1).strip()
            continue
        m = re.match(r"(?:tema|artigo|tcc(?:-artigo)?(?: sobre)?)\s*:?\s+(.+)", p, re.I)
        if m and not r["titulo_tema"] and len(m.group(1)) > 12 and "arquivo" not in low:
            r["titulo_tema"] = m.group(1).strip()
            continue
        m = re.match(r"^(.+?)\s*\(TCC sobre (.+)\)$", p)
        if m:
            r["curso"] = r["curso"] or m.group(1).strip()
            r["titulo_tema"] = r["titulo_tema"] or m.group(2).strip()
            continue
        if low in ESTADOS:
            r["cidade_uf"] = r["cidade_uf"] or p
            continue
        cid = CIDADE_UF.search(p)
        if cid and p.strip() == cid.group(1).strip() and not FACULDADE.search(p):
            r["cidade_uf"] = cid.group(1).strip()
            continue
        # "Engenharia Agronômica, UNEB (Euclides da Cunha/BA)"
        sub = dividir_virgulas(p) if not r["curso"] else [p]
        for s in sub:
            cid = CIDADE_UF.search(s)
            dentro = re.search(r"\(([^)]*)\)", s)
            if FACULDADE.search(s) and not r["faculdade"]:
                fac = s
                if dentro and (CIDADE_UF.search(dentro.group(1)) or not FACULDADE.search(dentro.group(1))):
                    lugar = dentro.group(1)
                    fac = s.replace(dentro.group(0), "").strip()
                    if CIDADE_UF.search(lugar):
                        r["cidade_uf"] = r["cidade_uf"] or CIDADE_UF.search(lugar).group(1).strip()
                    elif not FACULDADE.search(lugar):
                        fac = s  # ex.: "(UFBA)" fica junto
                # "Especialização em X (UFBA)" -> curso + faculdade
                m2 = re.match(r"(.+?)\s*\(([^)]+)\)$", fac)
                if m2 and FACULDADE.search(m2.group(2)) and not FACULDADE.search(m2.group(1)):
                    r["curso"] = r["curso"] or m2.group(1).strip()
                    r["faculdade"] = m2.group(2).strip()
                else:
                    m3 = re.match(r"^(Direito)\s+(UNI\w+)$", fac)
                    if m3:
                        r["curso"] = r["curso"] or m3.group(1)
                        r["faculdade"] = m3.group(2)
                    else:
                        r["faculdade"] = fac
            elif cid and not r["cidade_uf"] and len(s) < 40:
                r["cidade_uf"] = cid.group(1).strip()
            elif not r["curso"] and not re.search(r"arquivo|entrega|matr[ií]cula|curso a confirmar", low) and len(s) < 70:
                r["curso"] = s
            else:
                r["sobras"].append(s)
    return r


# ------------------------------------------------------------------ tipos e status
def tipo_de(texto):
    t = texto.lower()
    if "pré-banca" in t or "pre-banca" in t or "perguntas da banca" in t:
        if not re.search(r"correç|revis", t):
            return "pre_banca"
    if "horas complementares" in t:
        return "horas_complementares"
    if "estágio" in t:
        return "estagio"
    t = re.sub(r"revisão (bibliográfica|de escopo|de literatura)", "", t)  # tipos de TCC, não de correção
    if re.search(r"correç|formataç|revis|ajuste|retirada de ia|configuração abnt|organização do sumário", t):
        return "correcao_formatacao_ia"
    if "antiplágio" in t:
        return "antiplagio"
    if re.search(r"especializaç|mba|pós", t):
        return "pos_graduacao"
    if re.search(r"projeto de tcc|pré-tcc|pré-projeto", t):
        return "pre_projeto"
    if "artigo" in t:
        return "artigo"
    if re.search(r"\btcc\b|monografia", t):
        return "tcc_zero"
    return "outro"


STATUS = {
    "concluido": "concluido", "concluído": "concluido", "andamento": "em_producao",
    "em andamento": "em_producao", "aguardando pagamento": "aguardando_pagamento",
    "agendado": "agendado", "entregue": "entregue", "cancelado": "cancelado",
}


def parte_de(txt, valor=0):
    t = (txt or "").lower()
    if valor < 0 or "estorno" in t:
        return "estorno"
    if re.search(r"entrada|agendamento", t):
        return "entrada_50"
    if re.search(r"restante|final", t):
        return "final_50"
    if "integral" in t:
        return "integral"
    if "urgência" in t:
        return "urgencia"
    return "outro"


def forma_de(txt):
    t = (txt or "").lower()
    if t == "pix":
        return "pix"
    if "crédito" in t or "cartão" in t or "link" in t:
        return "credito_link"
    if "débito" in t:
        return "debito"
    return "outro"


def quando(data, hora="12:00"):
    """Data do app antigo (sem hora) no fuso de Brasília."""
    if not data:
        return None
    if "T" in data:
        return data
    return f"{data}T{hora}:00-03:00"


# ------------------------------------------------------------------ principal
def main(pasta, saida, previa=None):
    trab = json.load(open(f"{pasta}/trab.json", encoding="utf-8"))
    tarefas = json.load(open(f"{pasta}/tarefas.json", encoding="utf-8"))

    clientes = OrderedDict()
    sql = ["begin;"]
    linhas_previa = []

    for x in trab:
        nome_bruto = x["cliente"].strip()
        nome, _, servico = nome_bruto.partition(" · ")
        numero_emprestado = bool(re.search(r"pelo n[úu]mero", nome))
        nome = re.sub(r"\s*\(pelo n[úu]mero[^)]*\)", "", nome).strip()
        nums = telefones(x.get("contato", ""))
        primeiro_nome = nome.split()[0].lower()
        # mesmo número + mesmo primeiro nome = mesma pessoa (há irmãs que dividem o número)
        chave = (nums[0] + "|" + primeiro_nome) if nums else "sem-numero:" + nome.lower()
        c = clientes.get(chave)
        dados = separar_curso(x.get("curso", ""))
        if not c:
            c = clientes[chave] = {
                "id": uid("cliente", chave), "nome": nome, "emprestado": numero_emprestado,
                "whatsapp": nums[0] if nums else None,
                "outros_numeros": nums[1:], "curso": None, "faculdade": None, "cidade_uf": None,
                "orientador": None, "criado": x.get("criado") or quando(x.get("prazo")),
                "trabalhos": 0, "legado": chave,
            }
        else:
            for n in nums[1:]:
                if n not in c["outros_numeros"] and n != c["whatsapp"]:
                    c["outros_numeros"].append(n)
            if len(nome) > len(c["nome"]):  # fica com o nome mais completo
                c["nome"] = nome
            if x.get("criado") and (not c["criado"] or x["criado"] < c["criado"]):
                c["criado"] = x["criado"]
        for k in ("curso", "faculdade", "cidade_uf", "orientador"):
            if dados[k] and not c[k]:
                c[k] = dados[k]
        c["trabalhos"] += 1
        datas_pag = [quando(p.get("data")) for p in x.get("pagamentos", []) if p.get("data")]
        if not x.get("criado") and datas_pag and (not c["criado"] or min(datas_pag) < c["criado"]):
            c["criado"] = min(datas_pag)
        if not x.get("criado") and datas_pag:
            x["criado"] = min(datas_pag)

        tid = uid("trabalho", x["_id"])
        tipo_txt = x.get("tipo", "")
        tipo = tipo_de(tipo_txt + " " + servico)
        desc = tipo_txt + (f" · {servico}" if servico and servico.lower() not in tipo_txt.lower() else "")
        pag = re.search(r"(\d+)\s*p[aá]ginas", tipo_txt + " " + x.get("curso", ""))
        urg = 30 if "urgência" in tipo_txt.lower() else 0
        status = STATUS.get((x.get("status") or "").strip().lower(), "concluido")
        criado = x.get("criado") or quando(x.get("prazo"))
        if criado and criado[:10] > __import__("datetime").date.today().isoformat():
            criado = None  # data no futuro: usa a data da importação
        sql.append(
            "insert into public.trabalhos (id, cliente_id, tipo, tipo_descricao, titulo_tema, paginas, valor_total,"
            " taxa_urgencia_pct, status, prazo_entrega, correcoes_gratuitas, legado_id, criado_em) values ("
            + ",".join([q(tid), q(c["id"]), q(tipo), q(desc), q(dados["titulo_tema"]),
                        q(int(pag.group(1))) if pag else "null", q(float(x.get("valor") or 0)), q(urg), q(status),
                        q(quando(x.get("prazo"), "18:00")), q(tipo != "pre_banca"), q(x["_id"]),
                        q(criado) if criado else "now()"])
            + ") on conflict (legado_id) do nothing;"
        )

        # notas
        notas = []
        if x.get("obs"):
            notas.append(("observacao", x["obs"]))
        if dados["sobras"] or (x.get("curso") and (dados["sobras"])):
            notas.append(("observacao", "Do app antigo (campo curso): " + x["curso"]))
        for p in x.get("previstos") or []:
            notas.append(("combinado_valor",
                          f"Pagamento previsto: R$ {p.get('valor')} em {p.get('data')}. {p.get('desc', '')}".strip()))
        for i, (cat, txt) in enumerate(notas):
            sql.append(
                "insert into public.notas (id, trabalho_id, categoria, texto, origem, criado_em) values ("
                + ",".join([q(uid("nota", x["_id"], str(i))), q(tid), q(cat), q(txt), q("importacao"),
                            q(criado) if criado else "now()"])
                + ") on conflict (id) do nothing;"
            )

        # pagamentos
        for p in x.get("pagamentos", []):
            pdata = quando(p.get("data")) or criado or quando(x.get("prazo"))  # sem data: usa a do trabalho
            obs = " · ".join(v for v in [p.get("parte"), p.get("forma") if forma_de(p.get("forma")) == "outro" else None,
                                         p.get("obs")] if v)
            liquido = p.get("liquido") or p.get("recebe")
            sql.append(
                "insert into public.pagamentos (id, trabalho_id, valor, parte, forma, banco, data_hora, status,"
                " liquido, observacao, legado_id) values ("
                + ",".join([q(uid("pag", x["_id"], p["id"])), q(tid), q(float(p["valor"])), q(parte_de(p.get("parte"), float(p["valor"]))),
                            q(forma_de(p.get("forma"))), q(p.get("banco") or None), q(pdata) if pdata else "now()",
                            q("confirmado"), q(float(liquido)) if isinstance(liquido, (int, float)) else "null",
                            q(obs or None), q(x["_id"] + ":" + p["id"])])
                + ") on conflict (legado_id) do nothing;"
            )
            sql.append(
                "insert into public.historico (id, cliente_id, trabalho_id, evento, descricao, criado_em) values ("
                + ",".join([q(uid("hist-pag", x["_id"], p["id"])), q(c["id"]), q(tid), q("pagamento_recebido"),
                            q(f"Pagamento de R$ {float(p['valor']):.2f}".replace(".", ",") + f" ({p.get('parte', '')})"),
                            q(pdata) if pdata else "now()"])
                + ") on conflict (id) do nothing;"
            )

        # entregas
        for e in x.get("entregas", []):
            entregue_em = e.get("entregueEm") or e.get("data_entrega")
            st = "entregue" if e.get("entregue") else ("pronta" if e.get("pronto") else "agendada")
            if e.get("entregue") and not entregue_em:
                entregue_em = e.get("prazo")
            sql.append(
                "insert into public.entregas (id, trabalho_id, descricao, prazo, status, entregue_em, legado_id) values ("
                + ",".join([q(uid("ent", x["_id"], e["id"])), q(tid), q(e.get("desc") or "Entrega"),
                            q(quando(e.get("prazo") or x.get("prazo") or (criado or "")[:10], "18:00")), q(st),
                            q(quando(entregue_em, "18:00")), q(x["_id"] + ":" + e["id"])])
                + ") on conflict (legado_id) do nothing;"
            )
            if e.get("entregue"):
                sql.append(
                    "insert into public.historico (id, cliente_id, trabalho_id, evento, descricao, criado_em) values ("
                    + ",".join([q(uid("hist-ent", x["_id"], e["id"])), q(c["id"]), q(tid), q("entrega_feita"),
                                q((e.get("desc") or "Entrega")[:200]),
                                q(quando(entregue_em, "18:00") or criado) if (entregue_em or criado) else "now()"])
                    + ") on conflict (id) do nothing;"
                )

        linhas_previa.append({
            "antigo": {k: x.get(k) for k in ("cliente", "contato", "curso", "tipo", "status")},
            "novo": {"cliente": c["nome"], "whatsapp": c["whatsapp"], "outros_numeros": c["outros_numeros"],
                     "curso": dados["curso"], "faculdade": dados["faculdade"], "cidade_uf": dados["cidade_uf"],
                     "orientador": dados["orientador"], "tema": dados["titulo_tema"], "tipo": tipo, "status": status,
                     "paginas": int(pag.group(1)) if pag else None},
        })

    # Número dividido entre duas pessoas: fica com o dono, a outra guarda em outros_numeros.
    por_numero = {}
    for c in clientes.values():
        if c["whatsapp"]:
            por_numero.setdefault(c["whatsapp"], []).append(c)
    for num, donos in por_numero.items():
        if len(donos) > 1:
            donos.sort(key=lambda c: c["emprestado"])  # quem usou "pelo número de" não é o dono
            for c in donos[1:]:
                c["whatsapp"] = None
                c["outros_numeros"] = [num] + c["outros_numeros"]
    hoje = __import__("datetime").date.today().isoformat()
    for c in clientes.values():
        if c["criado"] and c["criado"][:10] > hoje:
            c["criado"] = None

    # clientes vêm antes dos trabalhos no SQL
    cli_sql = []
    for c in clientes.values():
        cli_sql.append(
            "insert into public.clientes (id, nome, whatsapp, outros_numeros, curso, faculdade, cidade_uf, orientador,"
            " ja_foi_cliente, legado_id, criado_em) values ("
            + ",".join([q(c["id"]), q(c["nome"]), q(c["whatsapp"]), q(c["outros_numeros"]), q(c["curso"]),
                        q(c["faculdade"]), q(c["cidade_uf"]), q(c["orientador"]), "true", q(c["legado"]),
                        q(c["criado"]) if c["criado"] else "now()"])
            + ") on conflict (legado_id) do nothing;"
        )
        cli_sql.append(
            "insert into public.historico (id, cliente_id, evento, descricao, criado_em) values ("
            + ",".join([q(uid("hist-cli", c["legado"])), q(c["id"]), q("cliente_criado"),
                        q("Cliente importado do app antigo"), q(c["criado"]) if c["criado"] else "now()"])
            + ") on conflict (id) do nothing;"
        )
    sql[1:1] = cli_sql

    for k in tarefas:
        sql.append(
            "insert into public.tarefas (id, titulo, area, data, hora, feito, legado_id, criado_em) values ("
            + ",".join([q(uid("tarefa", k["_id"])), q(k["titulo"]), q(k.get("area") or "trabalho"),
                        q(k.get("data") or None), q(k.get("hora") or None), q(bool(k.get("feito"))), q(k["_id"]),
                        q(k["criado"]) if k.get("criado") else "now()"])
            + ") on conflict (legado_id) do nothing;"
        )

    sql.append("commit;")
    open(saida, "w", encoding="utf-8").write("\n".join(sql))
    if previa:
        json.dump({"clientes": len(clientes), "trabalhos": len(trab), "tarefas": len(tarefas),
                   "exemplos": linhas_previa}, open(previa, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(clientes)} clientes, {len(trab)} trabalhos, {len(tarefas)} tarefas -> {saida}")


if __name__ == "__main__":
    main(*sys.argv[1:])
