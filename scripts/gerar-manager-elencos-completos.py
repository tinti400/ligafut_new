#!/usr/bin/env python3
"""Gera scripts/migracao-manager-elencos-completos.sql.

Fontes: manager-elencos-fonte-*.json (elencos reais pesquisados, com
fonte_url por clube) + bases eFootball/EA FC (overall/foto quando o
jogador já existe na base) + elencos atuais do Manager (complementos
regionais só onde a fonte do clube não fechou 23).
Homônimos reais coexistem: nome_chave inclui o clube.
"""
import glob, hashlib, json, sys, unicodedata, urllib.request, uuid
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_json_response

def sql(q):
    req = urllib.request.Request(
        "https://api.supabase.com/v1/projects/hceqyuvryhtihhbvacyo/database/query",
        method="POST", data=json.dumps({"query": q}).encode(),
        headers={"Content-Type": "application/json"})
    add_surrogate_to_request(req, "custom.supabase-management",
                             allowed_hosts=["api.supabase.com"])
    with urllib.request.urlopen(req, timeout=120) as r:
        return read_json_response(r)

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", (s or "").lower())
                   if unicodedata.category(c) != "Mn").strip()

SETOR = {"GOL": "GOL", "LD": "DEF", "ZAG": "DEF", "LE": "DEF",
         "VOL": "MEI", "MC": "MEI", "MEI": "MEI",
         "PD": "ATA", "PE": "ATA", "ATA": "ATA"}
QUOTA = {"GOL": 2, "DEF": 8, "MEI": 7, "ATA": 6}
FAIXA = {"A": (74, 80), "B": (71, 76), "C": (68, 73), "D": (66, 71), "SEM": (64, 69)}
PRECO = {71:71,72:80,73:92,74:105,75:120,76:138,77:158,78:182,79:210,80:242,
         81:280,82:325,83:378,84:440,85:515,86:600,87:700,88:820,89:960}
MAPA = {"Flamengo":"CR Flamengo","Palmeiras":"Palmeiras","São Paulo":"São Paulo F.C.",
 "Corinthians":"Corinthians","Atlético-MG":"Atlético-MG","Grêmio":"Grêmio FBPA",
 "Internacional":"SC Internacional","Fluminense":"Fluminense FC","Botafogo":"Botafogo FR",
 "Santos":"Santos FC","Bahia":"EC Bahia","Fortaleza":"Fortaleza","Vasco":"CR Vasco da Gama",
 "Cruzeiro":"Cruzeiro","Bragantino":"Red Bull Bragantino","Vitória":"EC Vitória",
 "Mirassol":"Mirassol FC","Athletico-PR":"Athletico Paranaense",
 "Chapecoense":"Chapecoense AF","Coritiba":"Coritiba FBC"}

clubes = sql("select c.id,c.nome,c.divisao,c.universo_id from manager_clubes c "
             "join manager_universos u on u.id=c.universo_id where u.nome='Brasil'")
atuais = sql("select * from manager_elencos")
base = sql("""
 select id,nome,posicao,overall,nacionalidade,valor,salario,
        coalesce(nullif(imagem_url,''),foto) imagem_url,time_origem,'efootball' fonte
 from jogadores_base_efootball
 union all
 select id,nome,posicao,overall,nacionalidade,valor,salario,
        coalesce(nullif(imagem_url,''),foto),time_origem,'eafc'
 from jogadores_base_liga""")

pesquisa = {}
for f in glob.glob("scripts/manager-elencos-fonte-*.json"):
    for c in json.load(open(f))["clubes"]:
        if c["clube"] in pesquisa:
            pesquisa[c["clube"]]["jogadores"] += c["jogadores"]
        else:
            pesquisa[c["clube"]] = c

# Índice da base por nome normalizado.
por_nome = {}
for b in base:
    por_nome.setdefault(norm(b["nome"]), []).append(b)

def match_base(clube, nome):
    cands = por_nome.get(norm(nome), [])
    if not cands:
        return None
    origem = MAPA.get(clube)
    do_clube = [b for b in cands if b["time_origem"] == origem]
    if do_clube:
        return max(do_clube, key=lambda b: b["overall"])
    # Nome completo e único na base: provável mesma pessoa (foto/overall).
    if len(nome.split()) >= 2 and len(cands) == 1:
        return cands[0]
    return None

def overall_pesquisa(divisao, clube, nome):
    lo, hi = FAIXA[divisao]
    h = int(hashlib.md5(f"{clube}|{norm(nome)}".encode()).hexdigest(), 16)
    return lo + h % (hi - lo + 1)

def valor_de(overall):
    mi = 10 if overall <= 70 else PRECO.get(overall, 960)
    return mi * 1_000_000

atuais_por_clube = {}
for a in atuais:
    atuais_por_clube.setdefault(a["clube_id"], []).append(a)

# Nomes de jogadores reais de algum clube pesquisado: complemento não pode
# repetir essas pessoas.
nomes_reais = {norm(j["nome"]) for c in pesquisa.values() for j in c["jogadores"]}
complementos_pool = [a for a in atuais if a["origem_tipo"] == "complemento_regional"
                     and norm(a["nome"]) not in nomes_reais]
complementos_pool.sort(key=lambda a: -a["overall"])
usados_complemento = set()

def similar(a, b):
    ta, tb = set(norm(a).split()), set(norm(b).split())
    return bool(ta and tb and (ta <= tb or tb <= ta))

final = []
cobertura = {}
for clube in sorted(clubes, key=lambda c: (c["divisao"], c["nome"])):
    nome_clube, divisao = clube["nome"], clube["divisao"]
    candidatos = []
    fonte = pesquisa.get(nome_clube)
    if fonte:
        for j in fonte["jogadores"]:
            b = match_base(nome_clube, j["nome"])
            ov = b["overall"] if b else overall_pesquisa(divisao, nome_clube, j["nome"])
            candidatos.append({
                "nome": j["nome"], "posicao": j["posicao"], "setor": SETOR[j["posicao"]],
                "overall": ov, "fonte": b["fonte"] if b else "pesquisa",
                "base_jogador_id": b["id"] if b else str(uuid.uuid5(uuid.NAMESPACE_URL, f"proliga-manager|{nome_clube}|{norm(j['nome'])}")),
                "nacionalidade": b["nacionalidade"] if b else None,
                "valor": float(b["valor"]) if b and b["valor"] else valor_de(ov),
                "imagem_url": b["imagem_url"] if b else None,
                "clube_origem": nome_clube, "origem_tipo": "clube_real",
                "com_foto": bool(b and b["imagem_url"]),
            })
    # Jogadores reais atuais que a pesquisa não listou (base do clube).
    for a in atuais_por_clube.get(clube["id"], []):
        if a["origem_tipo"] != "clube_real":
            continue
        if any(similar(a["nome"], c["nome"]) for c in candidatos):
            continue
        candidatos.append({
            "nome": a["nome"], "posicao": a["posicao"], "setor": a["setor"],
            "overall": a["overall"], "fonte": a["fonte"],
            "base_jogador_id": a["base_jogador_id"],
            "nacionalidade": a["nacionalidade"],
            "valor": float(a["valor"]) if a["valor"] else valor_de(a["overall"]),
            "imagem_url": a["imagem_url"], "clube_origem": nome_clube,
            "origem_tipo": "clube_real", "com_foto": bool(a["imagem_url"]),
        })
    # Dedupe dentro do clube (mesmo nome normalizado).
    vistos, unicos = set(), []
    for c in sorted(candidatos, key=lambda x: (-x["overall"], x["nome"])):
        if norm(c["nome"]) in vistos:
            continue
        vistos.add(norm(c["nome"])); unicos.append(c)
    candidatos = unicos

    escolhidos = []
    for setor, qtd in QUOTA.items():
        do_setor = [c for c in candidatos if c["setor"] == setor]
        escolhidos += do_setor[:qtd]
    # Setor curto: completa com excedente real do próprio clube.
    if len(escolhidos) < 23:
        resto = [c for c in candidatos if c not in escolhidos]
        escolhidos += resto[:23 - len(escolhidos)]
    # Ainda curto: complemento regional marcado, sem repetir pessoa.
    while len(escolhidos) < 23:
        falta_setor = max(QUOTA, key=lambda s: QUOTA[s] - sum(1 for c in escolhidos if c["setor"] == s))
        cand = next((a for a in complementos_pool
                     if a["setor"] == falta_setor
                     and norm(a["nome"]) not in usados_complemento
                     and all(norm(a["nome"]) != norm(c["nome"]) for c in escolhidos)), None)
        if cand is None:
            cand = next((a for a in complementos_pool
                         if norm(a["nome"]) not in usados_complemento), None)
        if cand is None:
            break
        usados_complemento.add(norm(cand["nome"]))
        escolhidos.append({
            "nome": cand["nome"], "posicao": cand["posicao"], "setor": cand["setor"],
            "overall": cand["overall"], "fonte": cand["fonte"],
            "base_jogador_id": cand["base_jogador_id"],
            "nacionalidade": cand["nacionalidade"],
            "valor": float(cand["valor"]) if cand["valor"] else valor_de(cand["overall"]),
            "imagem_url": cand["imagem_url"], "clube_origem": cand["clube_origem"],
            "origem_tipo": "complemento_regional", "com_foto": bool(cand["imagem_url"]),
        })

    # Titulares: melhor XI 1-4-3-3, completando com os melhores restantes.
    titulares = set()
    for setor, qtd in (("GOL",1),("DEF",4),("MEI",3),("ATA",3)):
        do_setor = sorted([c for c in escolhidos if c["setor"] == setor],
                          key=lambda x: -x["overall"])
        for c in do_setor[:qtd]:
            titulares.add(id(c))
    if len(titulares) < 11:
        for c in sorted(escolhidos, key=lambda x: -x["overall"]):
            if len(titulares) >= 11:
                break
            titulares.add(id(c))

    reais = sum(1 for c in escolhidos if c["origem_tipo"] == "clube_real")
    cobertura.setdefault(divisao, [0, 0, 0])
    cobertura[divisao][0] += reais
    cobertura[divisao][1] += len(escolhidos) - reais
    cobertura[divisao][2] += sum(1 for c in escolhidos if c["com_foto"])
    for c in escolhidos:
        c["clube_id"] = clube["id"]; c["universo_id"] = clube["universo_id"]
        c["nome_chave"] = f"{norm(c['nome'])}|{norm(nome_clube)}"
        c["salario"] = round(c["valor"] * 0.0075, 2)
        c["titular"] = id(c) in titulares
        final.append(c)

# Mesmo base_jogador_id em dois clubes (transferência/homônimo casado na
# base): mantém a identidade da base na divisão mais alta; nos demais vira
# registro de pesquisa sem foto, pra não repetir a pessoa da base.
ordem_div = {"A":0,"B":1,"C":2,"D":3,"SEM":4}
clube_div = {c["id"]: (ordem_div[c["divisao"]], c["nome"]) for c in clubes}
vistos_base = set()
for c in sorted(final, key=lambda x: clube_div[x["clube_id"]]):
    chave = (c["fonte"], c["base_jogador_id"])
    if chave in vistos_base and c["fonte"] != "pesquisa":
        c["fonte"] = "pesquisa"
        c["base_jogador_id"] = str(uuid.uuid5(uuid.NAMESPACE_URL, f"proliga-manager|{c['clube_origem']}|{norm(c['nome'])}"))
        c["imagem_url"] = None
        c["com_foto"] = False
    vistos_base.add((c["fonte"], c["base_jogador_id"]))

def esc(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"

linhas = []
for c in final:
    linhas.append("(" + ",".join(esc(c[k]) for k in (
        "universo_id","clube_id","fonte","base_jogador_id","nome","nome_chave",
        "posicao","setor","overall","nacionalidade","valor","salario",
        "imagem_url","clube_origem","origem_tipo","titular")) + ")")

sql_out = f"""-- ProLiga Manager: clubes completos com elencos reais.
-- Fontes: scripts/manager-elencos-fonte-*.json (fonte_url por clube) +
-- bases eFootball/EA FC para overall/foto de quem já existe na base.
-- Overall de quem só existe na pesquisa é calibrado por divisão.
-- Complemento regional só onde a fonte do clube não fechou 23.
-- Homônimos reais coexistem: nome_chave inclui o clube.
-- Idempotente; preserva id e gols_temporada de quem já estava no clube.

alter table public.manager_elencos
  drop constraint if exists manager_elencos_fonte_check;
alter table public.manager_elencos
  add constraint manager_elencos_fonte_check
  check (fonte in ('efootball','eafc','pesquisa'));
alter table public.manager_elencos
  drop constraint if exists manager_elencos_universo_id_nome_chave_key;
create unique index if not exists manager_elencos_clube_nome_uidx
  on public.manager_elencos(universo_id, clube_id, nome_chave);

drop table if exists pg_temp.manager_elenco_final;
create temp table manager_elenco_final (
  universo_id uuid, clube_id uuid, fonte text, base_jogador_id uuid,
  nome text, nome_chave text, posicao text, setor text, overall int,
  nacionalidade text, valor numeric, salario numeric, imagem_url text,
  clube_origem text, origem_tipo text, titular boolean
);
insert into pg_temp.manager_elenco_final values
{",\n".join(linhas)};

-- Atualiza quem já estava no mesmo clube (preserva id/gols).
update public.manager_elencos e set
  fonte = f.fonte, base_jogador_id = f.base_jogador_id, nome = f.nome,
  nome_chave = f.nome_chave, posicao = f.posicao, setor = f.setor,
  overall = f.overall, nacionalidade = f.nacionalidade, valor = f.valor,
  salario = f.salario, imagem_url = f.imagem_url,
  clube_origem = f.clube_origem, origem_tipo = f.origem_tipo,
  titular = f.titular
from pg_temp.manager_elenco_final f
where e.universo_id = f.universo_id and e.clube_id = f.clube_id
  and split_part(e.nome_chave, '|', 1) = split_part(f.nome_chave, '|', 1);

-- Remove quem saiu da seleção final.
delete from public.manager_elencos e
where e.universo_id in (select distinct universo_id from pg_temp.manager_elenco_final)
  and not exists (
    select 1 from pg_temp.manager_elenco_final f
    where f.clube_id = e.clube_id
      and split_part(f.nome_chave, '|', 1) = split_part(e.nome_chave, '|', 1)
  );

-- Insere os novos.
insert into public.manager_elencos (
  universo_id, clube_id, fonte, base_jogador_id, nome, nome_chave, posicao,
  setor, overall, nacionalidade, valor, salario, imagem_url, clube_origem,
  origem_tipo, titular
)
select f.universo_id, f.clube_id, f.fonte, f.base_jogador_id, f.nome,
       f.nome_chave, f.posicao, f.setor, f.overall, f.nacionalidade, f.valor,
       f.salario, f.imagem_url, f.clube_origem, f.origem_tipo, f.titular
from pg_temp.manager_elenco_final f
where not exists (
  select 1 from public.manager_elencos e
  where e.clube_id = f.clube_id
    and split_part(e.nome_chave, '|', 1) = split_part(f.nome_chave, '|', 1)
);

-- Força do clube deriva do elenco real: média dos 11 titulares.
update public.manager_clubes c
set forca = round(f.media)::int
from (
  select clube_id, avg(overall) as media
  from public.manager_elencos where titular group by clube_id
) f
where f.clube_id = c.id;
"""
open("scripts/migracao-manager-elencos-completos.sql", "w").write(sql_out)
print("final", len(final), "clubes", len(clubes))
for div in ("A","B","C","D","SEM"):
    r, comp, foto = cobertura[div]
    print(div, "reais", r, "complementos", comp, "com foto", foto, "total", r+comp)
