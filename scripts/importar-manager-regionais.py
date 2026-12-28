#!/usr/bin/env python3
"""Importa os clubes reais das divisões regionais maiores pro Manager.

Fontes: scripts/manager-regionais-*.json (pesquisa clube a clube, com
fonte_url). Insere clubes faltantes com elenco real de 23, corrige a
divisão regional dos já existentes e registra calendário do clube.
Idempotente: clube que já existe não é duplicado nem tem elenco refeito.
Uso: python3 scripts/importar-manager-regionais.py [--dry]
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
# Overall calibrado pela divisão regional (e nacional, quando maior).
FAIXA_REGIONAL = {1: (69, 76), 2: (66, 72), 3: (63, 69)}
FAIXA_NACIONAL = {"A": (74, 80), "B": (71, 76), "C": (68, 73), "D": (66, 71)}
PRECO = {71: 71, 72: 80, 73: 92, 74: 105, 75: 120, 76: 138, 77: 158,
         78: 182, 79: 210, 80: 242}
CAIXA = {1: 40, 2: 15, 3: 6}  # milhões, por divisão regional

def esc(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"

# --- pesquisa ---
estados = []
for f in sorted(glob.glob("scripts/manager-regionais-*.json")):
    d = json.load(open(f))
    if "estados" in d:
        estados += d["estados"]
    else:
        estados.append(d)

universo = sql("select id, temporada from manager_universos where nome='Brasil'")[0]
existentes = sql(
    f"select id, nome, uf, divisao, divisao_regional from manager_clubes "
    f"where universo_id='{universo['id']}'")
por_nome = {norm(c["nome"]): c for c in existentes}
# Nomes de jogadores já no universo: complemento nunca repete pessoa.
nomes_no_universo = {norm(r["nome"]) for r in sql(
    f"select nome from manager_elencos where universo_id='{universo['id']}'")}

# Pool de complemento: jogadores reais das bases sem clube no Manager,
# overall baixo (clube pequeno), marcados como complemento_regional.
pool = sql("""
  select id, nome, posicao, overall, nacionalidade, imagem_url, time_origem
  from jogadores_base_efootball
  where overall between 62 and 70 and posicao is not null
  order by overall desc limit 3000""")
pool = [p for p in pool if norm(p["nome"]) not in nomes_no_universo
        and p["posicao"] in SETOR]
usados_pool = set()

def complemento(setor):
    for p in pool:
        if SETOR[p["posicao"]] == setor and p["id"] not in usados_pool:
            usados_pool.add(p["id"])
            return p
    return None

def overall_de(clube, nome, nivel, nacional):
    lo, hi = FAIXA_REGIONAL[nivel]
    if nacional in FAIXA_NACIONAL:
        lo2, hi2 = FAIXA_NACIONAL[nacional]
        lo, hi = max(lo, lo2 - 2), max(hi, hi2 - 2)
    h = int(hashlib.md5(f"{clube}|{norm(nome)}".encode()).hexdigest(), 16)
    return lo + h % (hi - lo + 1)

relatorio = {}
novos_total = 0
for estado in estados:
    uf = estado["uf"]
    for divisao in estado["divisoes"]:
        nivel = divisao["nivel"]
        nome_comp = divisao["nome"]
        chave = f"{uf} {nome_comp}"
        stats = {"clubes": 0, "novos": 0, "elencos_completos": 0,
                 "complementos": 0, "jogadores": 0}
        relatorio[chave] = stats
        for item in divisao["clubes"]:
            stats["clubes"] += 1
            nome = item["clube"]
            nacional = item.get("divisao_nacional") or "SEM"
            atual = por_nome.get(norm(nome))
            if atual:
                # Corrige divisão regional/UF do clube já existente.
                if atual["uf"] != uf or atual["divisao_regional"] != nivel:
                    if not DRY:
                        sql(f"update manager_clubes set uf={esc(uf)}, "
                            f"divisao_regional={nivel} where id='{atual['id']}'")
                        nomes_uf = [d["nome"] for d in estado["divisoes"]]
                        lista = ",".join(esc(n) for n in nomes_uf)
                        sql(f"update manager_clube_competicoes "
                            f"set competicao={esc(nome_comp)} "
                            f"where clube_id='{atual['id']}' "
                            f"and temporada={universo['temporada']} "
                            f"and competicao in ({lista})")
                    print(f"~ {nome}: regional {atual['divisao_regional']} -> {nivel} ({nome_comp})")
                continue

            # Elenco real pesquisado, quota por setor até 23.
            candidatos, vistos = [], set()
            for j in item.get("jogadores") or []:
                if j["posicao"] not in SETOR or norm(j["nome"]) in vistos:
                    continue
                vistos.add(norm(j["nome"]))
                ov = overall_de(nome, j["nome"], nivel, nacional)
                candidatos.append({
                    "nome": j["nome"], "posicao": j["posicao"],
                    "setor": SETOR[j["posicao"]], "overall": ov,
                    "fonte": "pesquisa", "origem_tipo": "clube_real",
                    "base_jogador_id": str(uuid.uuid5(
                        uuid.NAMESPACE_URL,
                        f"proliga-manager|{nome}|{norm(j['nome'])}")),
                    "nacionalidade": None, "imagem_url": None,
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
                    "overall": min(p["overall"], FAIXA_REGIONAL[nivel][1]),
                    "fonte": "efootball", "origem_tipo": "complemento_regional",
                    "base_jogador_id": p["id"],
                    "nacionalidade": p["nacionalidade"],
                    "imagem_url": p["imagem_url"],
                    "clube_origem": p["time_origem"],
                })
            stats["complementos"] += len(escolhidos) - reais
            stats["jogadores"] += len(escolhidos)
            if reais >= 23:
                stats["elencos_completos"] += 1

            # Titulares: melhor XI 1-4-3-3; força = média dos titulares.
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
            caixa = CAIXA[nivel] * (4 if nacional in ("A", "B") else
                                    2 if nacional in ("C", "D") else 1)
            clube_id = str(uuid.uuid5(uuid.NAMESPACE_URL,
                                      f"proliga-manager-clube|{uf}|{norm(nome)}"))
            stats["novos"] += 1
            novos_total += 1
            print(f"+ {nome} ({nome_comp}, nacional {nacional}): "
                  f"{reais} reais + {len(escolhidos)-reais} complemento, força {forca}")
            if DRY:
                continue
            sql(f"""
              insert into manager_clubes
                (id, universo_id, nome, divisao, forca, caixa, moral_torcida,
                 moral_elenco, formacao, tatica, aberto_humano, uf, divisao_regional)
              values ({esc(clube_id)}, {esc(universo['id'])}, {esc(nome)},
                {esc(nacional)}, {forca}, {caixa}, 50, 50, '4-3-3',
                'equilibrada', true, {esc(uf)}, {nivel})
              on conflict (id) do nothing""")
            linhas = []
            for c in escolhidos:
                valor = (10 if c["overall"] <= 70
                         else PRECO.get(c["overall"], 280)) * 1_000_000
                linhas.append("(" + ",".join(esc(v) for v in [
                    str(uuid.uuid5(uuid.NAMESPACE_URL,
                                   f"proliga-manager-elenco|{nome}|{norm(c['nome'])}")),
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
                  on conflict (id) do nothing""")
                sql(f"""
                  insert into manager_direitos (universo_id, jogador_id, clube_id, percentual)
                  select universo_id, id, clube_id, 100 from manager_elencos
                  where clube_id={esc(clube_id)}
                    and id not in (select jogador_id from manager_direitos
                                   where universo_id={esc(universo['id'])})""")
            # Calendário do clube: regional classificado; nacional conforme
            # a divisão real (SEM busca Série D pelo estadual).
            entradas = [(nome_comp, "classificado",
                         "Divisão regional real do clube")]
            if nacional in ("A", "B"):
                entradas.append(("Copa do Brasil", "classificado",
                                 f"Clube da Série {nacional} entra direto na Copa do Brasil"))
            else:
                entradas.append(("Copa do Brasil", "a_definir",
                                 "Vaga pelo estadual: campeão e melhores campanhas do estado"))
            if nacional != "SEM":
                entradas.append((f"Brasileirão Série {nacional}", "classificado",
                                 "Divisão nacional real do clube"))
            else:
                entradas.append(("Brasileirão Série D", "a_definir",
                                 "Sem divisão nacional: só joga o regional. Acesso à Série D pela campanha no estadual (critério federativo)"))
            for comp, status, criterio in entradas:
                sql(f"""
                  insert into manager_clube_competicoes
                    (universo_id, clube_id, competicao, temporada, status, criterio)
                  select {esc(universo['id'])}, {esc(clube_id)}, {esc(comp)},
                         {universo['temporada']}, {esc(status)}, {esc(criterio)}
                  where not exists (select 1 from manager_clube_competicoes
                    where universo_id={esc(universo['id'])}
                      and clube_id={esc(clube_id)} and competicao={esc(comp)}
                      and temporada={universo['temporada']})""")

print("\n=== Cobertura por regional/divisão ===")
for chave, s in relatorio.items():
    print(f"{chave}: {s['clubes']} clubes ({s['novos']} novos), "
          f"elencos completos {s['elencos_completos']}, "
          f"complementos {s['complementos']}")
print(f"Total de clubes novos: {novos_total}{' (dry-run)' if DRY else ''}")
