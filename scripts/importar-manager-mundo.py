#!/usr/bin/env python3
"""Importa o universo mundial (UEFA/AFC/CAF/Concacaf/OFC) pro Manager.

Clubes/ligas/regulamentos: src/utils/managerMundoDados.json (pesquisa
por confederação). Elencos: bases eFootball (preferida, masculina) e
EA FC por time_origem, casando nome do clube com apelidos; onde a base
não cobre, complemento regional marcado — nenhum nome inventado.
Semeia continentais com classificados reais do ciclo atual,
Intercontinental com campeões vigentes e Mundial de Clubes 2029 com
os campeões já classificados do ciclo. Idempotente.
Uso: python3 scripts/importar-manager-mundo.py [--dry]
"""
import hashlib, json, re, sys, unicodedata, urllib.request, uuid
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
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return read_json_response(r)
    except urllib.error.HTTPError as e:
        print("ERRO SQL", e.code, e.read().decode()[:2000])
        raise

def norm(s):
    s = "".join(c for c in unicodedata.normalize("NFD", (s or "").lower())
                if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9 ]", " ", s).split()

STOP = {"fc", "cf", "sc", "ac", "afc", "cd", "ca", "club", "de", "the",
        "football", "futbol", "soccer", "fk", "sk", "if", "bk", "ec",
        "cr", "fr", "af", "fbc", "sfc", "sad", "sd", "ud", "rcd", "rc", "1900", "1899", "04", "05", "09"}
def chave_clube(nome):
    return " ".join(t for t in norm(nome) if t not in STOP)

def esc(v):
    if v is None: return "null"
    if isinstance(v, bool): return "true" if v else "false"
    if isinstance(v, (int, float)): return str(v)
    return "'" + str(v).replace("'", "''") + "'"

SETOR = {"GOL": "GOL", "GL": "GOL", "LD": "DEF", "ZAG": "DEF", "LE": "DEF",
         "VOL": "MEI", "MC": "MEI", "MEI": "MEI", "MD": "ATA", "ME": "ATA",
         "PD": "ATA", "PE": "ATA", "ATA": "ATA", "CA": "ATA"}
POSICAO = {"GL": "GOL", "CA": "ATA", "MD": "PD", "ME": "PE"}
QUOTA = {"GOL": 2, "DEF": 8, "MEI": 7, "ATA": 6}
PRECO = {71: 71, 72: 80, 73: 92, 74: 105, 75: 120, 76: 138, 77: 158,
         78: 182, 79: 210, 80: 242, 81: 280, 82: 325, 83: 378, 84: 440,
         85: 515, 86: 600, 87: 700, 88: 820, 89: 960, 90: 960, 91: 960}
# Caixa inicial por confederação/nível (R$ mi), retrato de mercado.
CAIXA = {"UEFA": 420, "AFC": 180, "CAF": 90, "Concacaf": 160, "OFC": 40}
# Faixa de overall do complemento por confederação.
FAIXA = {"UEFA": (66, 76), "AFC": (64, 74), "CAF": (62, 72),
         "Concacaf": (64, 74), "OFC": (60, 68)}

dados = json.load(open("src/utils/managerMundoDados.json"))
universo = sql("select id, temporada from manager_universos where nome='Brasil'")[0]
existentes = sql(f"select id, nome, pais, liga_pais from manager_clubes "
                 f"where universo_id='{universo['id']}'")
por_nome_pais = {(" ".join(norm(c["nome"])), c.get("pais") or "Brasil"): c
                 for c in existentes}
nomes_existentes = {" ".join(norm(c["nome"])) for c in existentes}

# Bases: jogadores por clube de origem.
por_clube_base = {}
for tabela, fonte in (("jogadores_base_efootball", "efootball"),
                      ("jogadores_base_liga", "eafc")):
    for p in sql(f"select id, nome, posicao, overall, nacionalidade, "
                 f"imagem_url, foto, time_origem from {tabela} "
                 f"where time_origem is not null"):
        if p["posicao"] not in SETOR:
            continue
        # EA FC mistura feminino no mesmo clube: CA/GL são do feminino.
        if fonte == "eafc" and p["posicao"] in ("CA", "GL"):
            continue
        chave = chave_clube(p["time_origem"])
        por_clube_base.setdefault(chave, []).append({**p, "fonte": fonte})

ids_no_universo = {str(r["base_jogador_id"]) for r in sql(
    f"select base_jogador_id from manager_elencos where universo_id='{universo['id']}'")}
nomes_no_universo = {" ".join(norm(r["nome"])) for r in sql(
    f"select nome from manager_elencos where universo_id='{universo['id']}'")}

# Pool de complemento: jogador real das bases fora do universo.
pool = []
vistos_pool = set()
for chave, jogadores in por_clube_base.items():
    for p in jogadores:
        nome_norm = " ".join(norm(p["nome"]))
        if nome_norm in nomes_no_universo or nome_norm in vistos_pool:
            continue
        if str(p["id"]) in ids_no_universo:
            continue
        if not (60 <= (p.get("overall") or 0) <= 76):
            continue
        vistos_pool.add(nome_norm)
        pool.append(p)
pool.sort(key=lambda p: -(p.get("overall") or 0))
usados_pool = set()
def complemento(setor, teto):
    for p in pool:
        if SETOR[p["posicao"]] == setor and p["id"] not in usados_pool \
                and (p.get("overall") or 0) <= teto:
            usados_pool.add(p["id"])
            return p
    return None

def jogadores_do_clube(nome):
    chave = chave_clube(nome)
    candidatos = list(por_clube_base.get(chave, []))
    if len(candidatos) < 23:
        # Apelidos do mesmo clube nas bases (Al Hilal / Al Hilal SFC etc.).
        for k, v in por_clube_base.items():
            if k and chave and k != chave and (k in chave or chave in k):
                candidatos += v
    # eFootball primeiro (masculino), EA FC completa; dedupe por nome.
    candidatos.sort(key=lambda p: (0 if p["fonte"] == "efootball" else 1,
                                   -(p.get("overall") or 0)))
    por_nome = {}
    for p in candidatos:
        por_nome.setdefault(" ".join(norm(p["nome"])), p)
    return list(por_nome.values())

relatorio = {}
linhas_clubes, linhas_elencos, linhas_competicoes_clube = [], [], []
novos_clubes = []
PRIORIDADE = {"UEFA": 0, "Concacaf": 1, "AFC": 2, "CAF": 3, "OFC": 4}
for liga in sorted(dados["ligas"],
                   key=lambda l: (PRIORIDADE.get(l["confederacao"], 9),
                                  l["nivel"], l["pais"], l["nome"])):
    confed, pais, nome_liga = liga["confederacao"], liga["pais"], liga["nome"]
    stats = relatorio.setdefault(f"{confed} — {nome_liga}", {
        "clubes": 0, "novos": 0, "completos": 0, "complementos": 0,
        "jogadores": 0, "com_foto": 0})
    for nome_original in liga["clubes"]:
        stats["clubes"] += 1
        nome = nome_original
        if (" ".join(norm(nome)), pais) not in por_nome_pais and \
                " ".join(norm(nome)) in nomes_existentes:
            nome = f"{nome} ({pais})"
        existente = por_nome_pais.get((" ".join(norm(nome)), pais))
        if existente:
            linhas_competicoes_clube.append((existente["id"], nome_liga,
                f"Clube da {nome_liga}: {liga['formato']} {liga['criterioContinental']}",
                "fase-de-liga"))
            continue
        da_base = jogadores_do_clube(nome_original)
        candidatos = []
        for p in da_base:
            nome_norm = " ".join(norm(p["nome"]))
            base_id = str(p["id"])
            if base_id in ids_no_universo or nome_norm in nomes_no_universo:
                base_id = str(uuid.uuid5(uuid.NAMESPACE_URL,
                    f"proliga-manager-mundo|{pais}|{nome}|{nome_norm}"))
            candidatos.append({
                "nome": p["nome"], "posicao": POSICAO.get(p["posicao"], p["posicao"]),
                "setor": SETOR[p["posicao"]], "overall": int(p["overall"] or 65),
                "fonte": p["fonte"], "origem_tipo": "clube_real",
                "base_jogador_id": base_id,
                "nacionalidade": p.get("nacionalidade"),
                "imagem_url": p.get("imagem_url") or p.get("foto"),
                "clube_origem": nome,
            })
            nomes_no_universo.add(nome_norm)
        escolhidos = []
        for setor, qtd in QUOTA.items():
            do_setor = sorted([c for c in candidatos if c["setor"] == setor],
                              key=lambda x: -x["overall"])
            escolhidos += do_setor[:qtd]
        if len(escolhidos) < 23:
            resto = [c for c in candidatos if c not in escolhidos]
            escolhidos += sorted(resto, key=lambda x: -x["overall"])[:23 - len(escolhidos)]
        reais = len(escolhidos)
        lo, hi = FAIXA.get(confed, (64, 74))
        while len(escolhidos) < 23:
            falta = max(QUOTA, key=lambda s: QUOTA[s] -
                        sum(1 for c in escolhidos if c["setor"] == s))
            p = complemento(falta, hi - (liga["nivel"] - 1) * 4)
            if not p:
                break
            escolhidos.append({
                "nome": p["nome"], "posicao": POSICAO.get(p["posicao"], p["posicao"]),
                "setor": SETOR[p["posicao"]],
                "overall": min(int(p["overall"] or lo), hi),
                "fonte": p["fonte"], "origem_tipo": "complemento_regional",
                "base_jogador_id": str(p["id"]),
                "nacionalidade": p.get("nacionalidade"),
                "imagem_url": p.get("imagem_url") or p.get("foto"),
                "clube_origem": p.get("time_origem"),
            })
            nomes_no_universo.add(" ".join(norm(p["nome"])))
        stats["complementos"] += len(escolhidos) - reais
        stats["jogadores"] += len(escolhidos)
        stats["com_foto"] += sum(1 for c in escolhidos if c["imagem_url"])
        if reais >= 23:
            stats["completos"] += 1
        titulares = set()
        for setor, qtd in (("GOL", 1), ("DEF", 4), ("MEI", 3), ("ATA", 3)):
            do_setor = sorted([c for c in escolhidos if c["setor"] == setor],
                              key=lambda x: -x["overall"])
            for c in do_setor[:qtd]:
                titulares.add(id(c))
        if len(titulares) < 11:
            for c in sorted(escolhidos, key=lambda x: -x["overall"]):
                if len(titulares) >= 11: break
                titulares.add(id(c))
        forca = round(sum(c["overall"] for c in escolhidos
                          if id(c) in titulares) / max(1, len(titulares)))
        if len(titulares) < 11:
            piso = {"UEFA": 70, "AFC": 66, "CAF": 62,
                    "Concacaf": 64, "OFC": 58}.get(confed, 64) - (liga["nivel"] - 1) * 4
            jitter = int(hashlib.md5(nome.encode()).hexdigest(), 16) % 5
            forca = max(forca, piso + jitter)
        clube_id = str(uuid.uuid5(uuid.NAMESPACE_URL,
                                  f"proliga-manager-clube|{pais}|{' '.join(norm(nome))}"))
        caixa = CAIXA.get(confed, 80) // max(1, liga["nivel"])
        if liga["nivel"] == 1 and confed == "UEFA" and pais in (
                "Inglaterra", "Espanha", "Alemanha", "Itália", "França"):
            caixa = 650
        linhas_clubes.append("(" + ",".join(esc(v) for v in [
            clube_id, universo["id"], nome, "EXT", forca, caixa * 1_000_000,
            50, 50, "4-3-3", "equilibrada", True, pais, nome_liga]) + ")")
        novos_clubes.append({"id": clube_id, "nome": nome, "pais": pais,
                             "liga_pais": nome_liga})
        por_nome_pais[(" ".join(norm(nome)), pais)] = novos_clubes[-1]
        nomes_existentes.add(" ".join(norm(nome)))
        stats["novos"] += 1
        for c in escolhidos:
            valor = (10 if c["overall"] <= 70
                     else PRECO.get(c["overall"], 960)) * 1_000_000
            linhas_elencos.append("(" + ",".join(esc(v) for v in [
                str(uuid.uuid5(uuid.NAMESPACE_URL,
                    f"proliga-manager-elenco|{pais}|{nome}|{' '.join(norm(c['nome']))}")),
                universo["id"], clube_id, c["fonte"], c["base_jogador_id"],
                c["nome"], f"{' '.join(norm(c['nome']))}|{' '.join(norm(nome))}",
                c["posicao"], c["setor"], c["overall"], c["nacionalidade"],
                valor, round(valor * 0.0075, 2), c["imagem_url"],
                c["clube_origem"], c["origem_tipo"], id(c) in titulares, 0,
                id(c) not in titulares, None]) + ")")
        linhas_competicoes_clube.append((clube_id, nome_liga,
            f"Clube da {nome_liga}: {liga['formato']} {liga['criterioContinental']}",
            "fase-de-liga"))

print(f"Clubes novos: {len(linhas_clubes)}, jogadores: {len(linhas_elencos)}")
if not DRY:
    for i in range(0, len(linhas_clubes), 200):
        sql(f"""insert into manager_clubes
          (id, universo_id, nome, divisao, forca, caixa, moral_torcida,
           moral_elenco, formacao, tatica, aberto_humano, pais, liga_pais)
          values {','.join(linhas_clubes[i:i+200])} on conflict (id) do nothing""")
    for i in range(0, len(linhas_elencos), 400):
        sql(f"""insert into manager_elencos
          (id, universo_id, clube_id, fonte, base_jogador_id, nome, nome_chave,
           posicao, setor, overall, nacionalidade, valor, salario, imagem_url,
           clube_origem, origem_tipo, titular, gols_temporada, reserva,
           posicao_escalacao)
          values {','.join(linhas_elencos[i:i+400])} on conflict do nothing""")
    sql(f"""insert into manager_direitos (universo_id, jogador_id, clube_id, percentual)
      select universo_id, id, clube_id, 100 from manager_elencos
      where universo_id={esc(universo['id'])}
        and id not in (select jogador_id from manager_direitos
                       where universo_id={esc(universo['id'])})""")

    # Competições do universo: ligas do mundo + continentais + FIFA.
    ordem = 100
    linhas_comp = []
    for liga in dados["ligas"]:
        ordem += 1
        linhas_comp.append("(" + ",".join(esc(v) for v in [
            universo["id"], liga["nome"], "liga", liga["pais"], "EXT", True,
            ordem, "agosto a maio" if liga["confederacao"] == "UEFA" else "ano inteiro",
            f"{liga['formato']} Acesso: {liga['acesso']} Rebaixamento: {liga['rebaixamento']} "
            f"{liga['criterioContinental']}"]) + ")")
    continentais = [
        ("Champions League", "UEFA", "setembro a maio"),
        ("Europa League", "UEFA", "setembro a maio"),
        ("Conference League", "UEFA", "setembro a maio"),
        ("Supercopa da UEFA", "UEFA", "agosto"),
        ("AFC Champions League Elite", "AFC", "setembro a maio"),
        ("AFC Champions League Two", "AFC", "setembro a maio"),
        ("AFC Challenge League", "AFC", "outubro a maio"),
        ("CAF Champions League", "CAF", "agosto a maio"),
        ("CAF Confederation Cup", "CAF", "agosto a maio"),
        ("Concacaf Champions Cup", "Concacaf", "fevereiro a junho"),
        ("Concacaf Central American Cup", "Concacaf", "agosto a dezembro"),
        ("Concacaf Caribbean Cup", "Concacaf", "agosto a dezembro"),
        ("OFC Champions League", "OFC", "março a maio"),
        ("OFC Pro League", "OFC", "janeiro a maio"),
        ("Intercontinental FIFA", "FIFA", "dezembro"),
        ("Copa do Mundo de Clubes FIFA", "FIFA", "junho a julho (a cada 4 anos)"),
    ]
    for nome_comp, confed, periodo in continentais:
        ordem += 1
        linhas_comp.append("(" + ",".join(esc(v) for v in [
            universo["id"], nome_comp, "continental", confed, None, True,
            ordem, periodo, "Classificados reais do ciclo atual no pontapé "
            "inicial; depois, vagas pelos critérios de cada país/confederação"]) + ")")
    for i in range(0, len(linhas_comp), 200):
        sql(f"""insert into manager_competicoes
          (universo_id, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio)
          select v.universo_id::uuid, v.nome, v.tipo, v.pais, v.divisao, v.ativa::boolean, v.ordem::integer, v.periodo, v.criterio from (values {','.join(linhas_comp[i:i+200])})
            as v(universo_id, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio)
          where not exists (select 1 from manager_competicoes mc
            where mc.universo_id=v.universo_id::uuid and mc.nome=v.nome)""")
    # Ativa as que já existiam desligadas (Champions/Premier/La Liga).
    sql(f"""update manager_competicoes set ativa=true
      where universo_id={esc(universo['id'])}
        and nome in ('Champions League','Premier League','La Liga')""")

    # Inscrições: liga nacional de cada clube novo.
    linhas = ["(" + ",".join(esc(v) for v in [
        universo["id"], clube_id, comp, universo["temporada"],
        "classificado", criterio, fase]) + ")"
        for clube_id, comp, criterio, fase in linhas_competicoes_clube]
    for i in range(0, len(linhas), 400):
        sql(f"""insert into manager_clube_competicoes
          (universo_id, clube_id, competicao, temporada, status, criterio, fase_entrada)
          values {','.join(linhas[i:i+400])}
          on conflict (universo_id, clube_id, competicao, temporada) do nothing""")

    # Continentais: classificados reais do ciclo atual.
    clubes_todos = sql(f"select id, nome, pais from manager_clubes "
                       f"where universo_id='{universo['id']}'")
    por_nome = {}
    for c in clubes_todos:
        por_nome.setdefault((" ".join(norm(c["nome"])), c.get("pais") or "Brasil"), c)
        por_nome.setdefault((" ".join(norm(c["nome"])), None), c)
    ALIAS_PAIS = {"Tchéquia": "República Tcheca"}
    ALIAS_NOME = {
        "Olympique Lyonnais": "Lyon", "Crvena Zvezda": "Red Star Belgrade",
        "Hamrun Spartans": "Ħamrun Spartans", "Omonoia Nicosia": "Omonia Nicosia",
        "Slavia Praha": "Slavia Prague", "Sparta Praha": "Sparta Prague",
        "FC Viktoria Plzeň": "Viktoria Plzeň", "SK Sigma Olomouc": "Sigma Olomouc",
    }
    def achar(nome, pais):
        nome = ALIAS_NOME.get(nome, nome)
        pais = ALIAS_PAIS.get(pais, pais)
        achado = por_nome.get((" ".join(norm(nome)), pais)) or \
            por_nome.get((" ".join(norm(nome)), None))
        if achado:
            return achado
        chave = chave_clube(nome)
        candidatos = [c for c in clubes_todos
                      if chave_clube(c["nome"]) == chave and
                      (not pais or c.get("pais") == pais)]
        if len(candidatos) == 1:
            return candidatos[0]
        # Apelido contido (Olympique de Marseille x Marseille, AS Roma x Roma).
        tokens = set(chave.split())
        candidatos = []
        for c in clubes_todos:
            if pais and c.get("pais") != pais:
                continue
            tokens_c = set(chave_clube(c["nome"]).split())
            if tokens and tokens_c and (tokens <= tokens_c or tokens_c <= tokens):
                candidatos.append(c)
        if len(candidatos) == 1:
            return candidatos[0]
        if candidatos:
            return min(candidatos, key=lambda c: abs(
                len(chave_clube(c["nome"]).split()) - len(tokens)))
        return None

    nomes_cont = [c[0] for c in continentais]
    sql(f"""delete from manager_clube_competicoes
      where universo_id={esc(universo['id'])} and temporada={universo['temporada']}
        and competicao in ({','.join(esc(n) for n in nomes_cont)})
        and not exists (select 1 from manager_jogos j
          where j.universo_id={esc(universo['id'])}
            and j.competicao in ({','.join(esc(n) for n in nomes_cont)}))""")
    entradas, faltantes = [], []
    for cont in dados["continentais"]:
        for c in cont["classificados"]:
            clube = achar(c["clube"], c.get("pais"))
            if not clube:
                clube_id = str(uuid.uuid5(uuid.NAMESPACE_URL,
                    f"proliga-manager-mundo|{c.get('pais')}|{c['clube']}"))
                sql(f"""insert into manager_clubes
                  (id, universo_id, nome, divisao, forca, caixa, moral_torcida,
                   moral_elenco, formacao, tatica, aberto_humano, pais, liga_pais)
                  values ({esc(clube_id)}, {esc(universo['id'])}, {esc(c['clube'])},
                   'EXT', 68, 50000000, 50, 50, '4-3-3', 'equilibrada', true,
                   {esc(c.get('pais'))}, null)
                  on conflict (id) do nothing""")
                clube = {"id": clube_id, "nome": c["clube"], "pais": c.get("pais")}
                clubes_todos.append(clube)
                faltantes.append(f"criado sem liga: {cont['nome']}: {c['clube']} ({c.get('pais')})")
            entradas.append((clube["id"], cont["nome"], universo["temporada"],
                             f"{c['criterio']} (classificado real do ciclo atual)",
                             c["faseEntrada"]))
    # Intercontinental: campeões continentais vigentes.
    campeoes_vigentes = [
        ("Paris Saint-Germain", "França", "UEFA", "Campeão da Champions League"),
        ("Flamengo", "Brasil", "CONMEBOL", "Campeão da Libertadores"),
        ("Cruz Azul", "México", "Concacaf", "Campeão da Concacaf Champions Cup"),
        ("Al-Ahli", "Arábia Saudita", "AFC", "Campeão da AFC Champions League Elite"),
        ("Pyramids", "Egito", "CAF", "Campeão da CAF Champions League"),
        ("Auckland City", "Nova Zelândia", "OFC", "Campeão da OFC Champions League"),
    ]
    for nome, pais, confed, criterio in campeoes_vigentes:
        clube = achar(nome, pais)
        if clube:
            entradas.append((clube["id"], "Intercontinental FIFA",
                             universo["temporada"], criterio, confed))
        else:
            faltantes.append(f"Intercontinental: {nome} ({pais})")
    # Mundial de Clubes 2029: campeões do ciclo já classificados.
    for nome, pais, criterio in [
        ("Paris Saint-Germain", "França", "Campeão da Champions League do ciclo (UEFA)"),
        ("Flamengo", "Brasil", "Campeão da Libertadores do ciclo (CONMEBOL)"),
        ("Cruz Azul", "México", "Campeão da Concacaf Champions Cup do ciclo"),
        ("Al-Ahli", "Arábia Saudita", "Campeão da AFC Champions League Elite do ciclo"),
        ("Pyramids", "Egito", "Campeão da CAF Champions League do ciclo"),
        ("Auckland City", "Nova Zelândia", "Representante da OFC do ciclo"),
    ]:
        clube = achar(nome, pais)
        if clube:
            entradas.append((clube["id"], "Copa do Mundo de Clubes FIFA", 2029,
                             criterio, "grupos"))
    linhas = ["(" + ",".join(esc(v) for v in [
        universo["id"], clube_id, comp, temporada, "classificado", criterio, fase]) + ")"
        for clube_id, comp, temporada, criterio, fase in entradas]
    for i in range(0, len(linhas), 400):
        sql(f"""insert into manager_clube_competicoes
          (universo_id, clube_id, competicao, temporada, status, criterio, fase_entrada)
          values {','.join(linhas[i:i+400])}
          on conflict (universo_id, clube_id, competicao, temporada)
          do update set status='classificado', fase_entrada=excluded.fase_entrada,
                        criterio=excluded.criterio""")
    print(f"\nInscrições continentais semeadas: {len(entradas)}")
    if faltantes:
        print("Classificados sem clube no universo (conferir nome):")
        for f in faltantes:
            print(" -", f)

print("\n=== Cobertura por liga ===")
for chave, s in relatorio.items():
    print(f"{chave}: {s['clubes']} clubes ({s['novos']} novos), "
          f"{s['completos']} elencos completos da base, {s['jogadores']} jogadores, "
          f"{s['complementos']} complementos, {s['com_foto']} com foto")
