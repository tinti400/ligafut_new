#!/usr/bin/env python3
"""Importa o universo sul-americano pro ProLiga Manager.

Fontes: scripts/manager-sulamerica-*.json (pesquisa clube a clube, com
fonte_url). Insere clubes dos 9 países com elenco real de 23, direitos,
calendário (liga nacional) e semeia Libertadores/Sul-Americana pelas
cotas reais da CONMEBOL. Idempotente.
Uso: python3 scripts/importar-manager-sulamerica.py [--dry]
"""
import glob, hashlib, json, sys, unicodedata, urllib.request, uuid
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_json_response

DRY = "--dry" in sys.argv

def sql(q):
    req = urllib.request.Request(
        "https://api.supabase.com/v1/projects/hceqyuvryhtihhbvacyo/database/query",
        method="POST", data=json.dumps({"query": q}).encode(),
        headers={"Content-Type": "application/json"})
    add_surrogate_to_request(req, "custom.supabase-management",
                             allowed_hosts=["api.supabase.com"])
    with urllib.request.urlopen(req, timeout=180) as r:
        return read_json_response(r)

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", (s or "").lower())
                   if unicodedata.category(c) != "Mn").strip()

SETOR = {"GOL": "GOL", "LD": "DEF", "ZAG": "DEF", "LE": "DEF",
         "VOL": "MEI", "MC": "MEI", "MEI": "MEI",
         "PD": "ATA", "PE": "ATA", "ATA": "ATA"}
QUOTA = {"GOL": 2, "DEF": 8, "MEI": 7, "ATA": 6}
FAIXA = {"Argentina": (72, 80), "Colômbia": (70, 77), "Chile": (70, 77),
         "Uruguai": (70, 77), "Paraguai": (69, 76), "Peru": (69, 76),
         "Equador": (69, 76), "Bolívia": (67, 74), "Venezuela": (67, 74)}
VAGAS = {"Argentina": (6, 6)}
PRECO = {71: 71, 72: 80, 73: 92, 74: 105, 75: 120, 76: 138, 77: 158,
         78: 182, 79: 210, 80: 242, 81: 280, 82: 325}
CAIXA = {"Argentina": 220, "Colômbia": 120, "Chile": 110, "Uruguai": 110,
         "Paraguai": 90, "Peru": 90, "Equador": 90, "Bolívia": 60,
         "Venezuela": 60}

def esc(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"

paises = []
for f in sorted(glob.glob("scripts/manager-sulamerica-*.json")):
    if f.endswith("cores.json"):
        continue
    paises += json.load(open(f)).get("paises", [])

universo = sql("select id, temporada from manager_universos where nome='Brasil'")[0]
existentes = sql(
    f"select id, nome, pais from manager_clubes where universo_id='{universo['id']}'")
por_nome_pais = {(norm(c["nome"]), c.get("pais") or "Brasil"): c for c in existentes}
nomes_no_universo = {norm(r["nome"]) for r in sql(
    f"select nome from manager_elencos where universo_id='{universo['id']}'")}
ids_no_universo = {str(r["base_jogador_id"]) for r in sql(
    f"select base_jogador_id from manager_elencos where universo_id='{universo['id']}'")}

# Bases: foto/overall reais quando o jogador pesquisado já existe nelas.
base_por_nome = {}
for tabela, fonte in (("jogadores_base_efootball", "efootball"),
                      ("jogadores_base_liga", "eafc")):
    try:
        for p in sql(f"select id, nome, posicao, overall, nacionalidade, "
                     f"imagem_url, time_origem from {tabela}"):
            base_por_nome.setdefault(norm(p["nome"]), {**p, "fonte": fonte})
    except Exception as e:
        print(f"aviso: base {tabela} indisponível ({e})")

pool = [p for nome, p in base_por_nome.items()
        if nome not in nomes_no_universo and p.get("posicao") in SETOR
        and 62 <= (p.get("overall") or 0) <= 72]
pool.sort(key=lambda p: -(p.get("overall") or 0))
usados_pool = set()

def complemento(setor):
    for p in pool:
        if SETOR[p["posicao"]] == setor and p["id"] not in usados_pool:
            usados_pool.add(p["id"])
            return p
    return None

def overall_de(clube, nome, pais):
    lo, hi = FAIXA.get(pais, (68, 75))
    h = int(hashlib.md5(f"{clube}|{norm(nome)}".encode()).hexdigest(), 16)
    return lo + h % (hi - lo + 1)

cores = {}
relatorio = {}
for pais_item in paises:
    pais = pais_item["pais"]
    liga = pais_item["liga"]
    # Nome da competição no padrão do site: "Liga (País)".
    canonica = {"Argentina": "Liga Profesional (Argentina)",
                "Uruguai": "Primera División (Uruguai)",
                "Paraguai": "Primera División (Paraguai)",
                "Chile": "Primera División (Chile)",
                "Colômbia": "Primera A (Colômbia)",
                "Peru": "Liga 1 (Peru)", "Equador": "LigaPro (Equador)",
                "Bolívia": "División Profesional (Bolívia)",
                "Venezuela": "Liga FUTVE (Venezuela)"}
    competicao = canonica.get(pais, f"{liga} ({pais})")
    stats = {"clubes": 0, "novos": 0, "elencos_completos": 0,
             "complementos": 0, "jogadores": 0, "com_foto": 0}
    relatorio[f"{pais} — {competicao}"] = stats
    for item in pais_item["clubes"]:
        stats["clubes"] += 1
        nome = item["clube"]
        if item.get("cores"):
            cores[nome.lower()] = item["cores"][:2]
        # Nome repetido em outro país (Fortaleza COL x BRA): sufixo do país.
        if (norm(nome), pais) not in por_nome_pais and \
                any(norm(c["nome"]) == norm(nome) for c in existentes):
            nome = f"{nome} ({pais})"
        existente = por_nome_pais.get((norm(nome), pais))
        if existente:
            qtd = sql(f"select count(*) n from manager_elencos where clube_id='{existente['id']}'")[0]["n"]
            if qtd >= 23:
                continue
        candidatos, vistos = [], set()
        for j in item.get("jogadores") or []:
            if j["posicao"] not in SETOR or norm(j["nome"]) in vistos:
                continue
            vistos.add(norm(j["nome"]))
            da_base = base_por_nome.get(norm(j["nome"]))
            if da_base and str(da_base["id"]) in ids_no_universo:
                # Pessoa já está em outro elenco do universo: mantém foto/
                # overall da base, mas com registro próprio de pesquisa.
                da_base = {**da_base, "id": str(uuid.uuid5(
                    uuid.NAMESPACE_URL,
                    f"proliga-manager|{pais}|{nome}|{norm(j['nome'])}")),
                    "fonte": "pesquisa"}
            ov = overall_de(nome, j["nome"], pais)
            if da_base and da_base.get("overall"):
                lo, hi = FAIXA.get(pais, (68, 75))
                ov = max(lo, min(hi + 3, da_base["overall"]))
            candidatos.append({
                "nome": j["nome"], "posicao": j["posicao"],
                "setor": SETOR[j["posicao"]], "overall": ov,
                "fonte": da_base["fonte"] if da_base else "pesquisa",
                "origem_tipo": "clube_real",
                "base_jogador_id": str(da_base["id"]) if da_base else str(uuid.uuid5(
                    uuid.NAMESPACE_URL,
                    f"proliga-manager|{pais}|{nome}|{norm(j['nome'])}")),
                "nacionalidade": da_base.get("nacionalidade") if da_base else None,
                "imagem_url": da_base.get("imagem_url") if da_base else None,
                "clube_origem": nome,
            })
        escolhidos = []
        for setor, qtd in QUOTA.items():
            do_setor = sorted([c for c in candidatos if c["setor"] == setor],
                              key=lambda x: -x["overall"])
            escolhidos += do_setor[:qtd]
        if len(escolhidos) < 23:
            resto = [c for c in candidatos if c not in escolhidos]
            escolhidos += resto[:23 - len(escolhidos)]
        reais = len(escolhidos)
        while len(escolhidos) < 23:
            falta = max(QUOTA, key=lambda s: QUOTA[s] -
                        sum(1 for c in escolhidos if c["setor"] == s))
            p = complemento(falta)
            if not p:
                break
            escolhidos.append({
                "nome": p["nome"], "posicao": p["posicao"],
                "setor": SETOR[p["posicao"]],
                "overall": min(p["overall"], FAIXA.get(pais, (68, 75))[1]),
                "fonte": p["fonte"], "origem_tipo": "complemento_regional",
                "base_jogador_id": str(p["id"]),
                "nacionalidade": p.get("nacionalidade"),
                "imagem_url": p.get("imagem_url"),
                "clube_origem": p.get("time_origem"),
            })
        stats["complementos"] += len(escolhidos) - reais
        stats["jogadores"] += len(escolhidos)
        stats["com_foto"] += sum(1 for c in escolhidos if c["imagem_url"])
        if reais >= 23:
            stats["elencos_completos"] += 1
        titulares = set()
        for setor, qtd in (("GOL", 1), ("DEF", 4), ("MEI", 3), ("ATA", 3)):
            do_setor = sorted([c for c in escolhidos if c["setor"] == setor],
                              key=lambda x: -x["overall"])
            for c in do_setor[:qtd]:
                titulares.add(id(c))
        if len(titulares) < 11:
            for c in sorted(escolhidos, key=lambda x: -x["overall"]):
                if len(titulares) >= 11:
                    break
                titulares.add(id(c))
        forca = round(sum(c["overall"] for c in escolhidos
                          if id(c) in titulares) / max(1, len(titulares)))
        clube_id = str(uuid.uuid5(uuid.NAMESPACE_URL,
                                  f"proliga-manager-clube|{pais}|{norm(nome)}"))
        stats["novos"] += 1
        existentes.append({"id": clube_id, "nome": nome, "pais": pais})
        por_nome_pais[(norm(nome), pais)] = existentes[-1]
        print(f"+ {nome} ({competicao}): {reais} reais + "
              f"{len(escolhidos)-reais} complemento, força {forca}")
        if DRY:
            continue
        sql(f"""
          insert into manager_clubes
            (id, universo_id, nome, divisao, forca, caixa, moral_torcida,
             moral_elenco, formacao, tatica, aberto_humano, pais, liga_pais)
          values ({esc(clube_id)}, {esc(universo['id'])}, {esc(nome)},
            'EXT', {forca}, {CAIXA.get(pais, 80)}, 50, 50, '4-3-3',
            'equilibrada', true, {esc(pais)}, {esc(competicao)})
          on conflict (id) do nothing""")
        linhas = []
        for c in escolhidos:
            valor = (10 if c["overall"] <= 70
                     else PRECO.get(c["overall"], 280)) * 1_000_000
            linhas.append("(" + ",".join(esc(v) for v in [
                str(uuid.uuid5(uuid.NAMESPACE_URL,
                               f"proliga-manager-elenco|{pais}|{nome}|{norm(c['nome'])}")),
                universo["id"], clube_id, c["fonte"], c["base_jogador_id"],
                c["nome"], f"{norm(c['nome'])}|{norm(nome)}", c["posicao"],
                c["setor"], c["overall"], c["nacionalidade"], valor,
                round(valor * 0.0075, 2), c["imagem_url"], c["clube_origem"],
                c["origem_tipo"], id(c) in titulares, 0,
                id(c) not in titulares, None]) + ")")
        if linhas:
            sql(f"""
              insert into manager_elencos
                (id, universo_id, clube_id, fonte, base_jogador_id, nome,
                 nome_chave, posicao, setor, overall, nacionalidade, valor,
                 salario, imagem_url, clube_origem, origem_tipo, titular,
                 gols_temporada, reserva, posicao_escalacao)
              values {','.join(linhas)}
              on conflict do nothing""")
            sql(f"""
              insert into manager_direitos (universo_id, jogador_id, clube_id, percentual)
              select universo_id, id, clube_id, 100 from manager_elencos
              where clube_id={esc(clube_id)}
                and id not in (select jogador_id from manager_direitos
                               where universo_id={esc(universo['id'])})""")
        sql(f"""
          insert into manager_clube_competicoes
            (universo_id, clube_id, competicao, temporada, status, criterio)
          select {esc(universo['id'])}, {esc(clube_id)}, {esc(competicao)},
                 {universo['temporada']}, 'classificado',
                 {esc('Clube da ' + competicao + ': formato e vagas continentais do país')}
          where not exists (select 1 from manager_clube_competicoes
            where universo_id={esc(universo['id'])}
              and clube_id={esc(clube_id)} and competicao={esc(competicao)}
              and temporada={universo['temporada']})""")

if not DRY:
    json.dump(cores, open("scripts/manager-sulamerica-cores.json", "w"),
              ensure_ascii=False, indent=1)
    # Continental da temporada pelas cotas reais: força como retrato da
    # campanha passada (sem tabela anterior dos países novos).
    clubes = sql(f"select id, nome, pais, divisao, forca from manager_clubes "
                 f"where universo_id='{universo['id']}'")
    sql(f"delete from manager_clube_competicoes where universo_id='{universo['id']}' "
        f"and temporada={universo['temporada']} "
        f"and competicao in ('Libertadores','Sul-Americana')")
    entradas = []
    serie_a = sorted([c for c in clubes if c["divisao"] == "A"],
                     key=lambda c: -c["forca"])
    for c in serie_a[:7]:
        entradas.append((c["id"], "Libertadores", "Cota Brasil (7): posição no Brasileirão anterior"))
    for c in serie_a[7:13]:
        entradas.append((c["id"], "Sul-Americana", "Cota Brasil (6): posição no Brasileirão anterior"))
    for pais in sorted({c["pais"] for c in clubes if c["pais"] and c["pais"] != "Brasil"}):
        vagas_lib, vagas_sul = VAGAS.get(pais, (4, 4))
        do_pais = sorted([c for c in clubes if c["pais"] == pais],
                         key=lambda c: -c["forca"])
        for c in do_pais[:vagas_lib]:
            entradas.append((c["id"], "Libertadores", f"Cota {pais} ({vagas_lib}): campanha na liga do país"))
        for c in do_pais[vagas_lib:vagas_lib + vagas_sul]:
            entradas.append((c["id"], "Sul-Americana", f"Cota {pais} ({vagas_sul}): campanha na liga do país"))
    linhas = ["(" + ",".join(esc(v) for v in [
        universo["id"], clube_id, comp, universo["temporada"],
        "classificado", criterio]) + ")"
        for clube_id, comp, criterio in entradas]
    for i in range(0, len(linhas), 200):
        sql(f"insert into manager_clube_competicoes "
            f"(universo_id, clube_id, competicao, temporada, status, criterio) "
            f"values {','.join(linhas[i:i+200])}")
    print(f"\nContinental semeado: {sum(1 for e in entradas if e[1]=='Libertadores')} "
          f"Libertadores, {sum(1 for e in entradas if e[1]=='Sul-Americana')} Sul-Americana")

print("\n=== Cobertura por liga ===")
for chave, s in relatorio.items():
    print(f"{chave}: {s['clubes']} clubes ({s['novos']} novos), "
          f"{s['elencos_completos']} elencos completos, {s['jogadores']} jogadores, "
          f"{s['complementos']} complementos, {s['com_foto']} com foto")
