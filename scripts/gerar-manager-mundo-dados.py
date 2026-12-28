#!/usr/bin/env python3
"""Consolida scripts/manager-mundo-*.json (pesquisa por confederação)
em src/utils/managerMundoDados.json pro motor managerMundo.ts."""
import glob, json, unicodedata

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", (s or "").lower())
                   if unicodedata.category(c) != "Mn").strip()

NOME_COMP = {
    "UEFA Champions League": "Champions League",
    "UEFA Europa League": "Europa League",
    "UEFA Conference League": "Conference League",
    "UEFA Super Cup (Supercopa da UEFA)": "Supercopa da UEFA",
    "Supercopa da UEFA": "Supercopa da UEFA",
}

ligas, continentais = [], []
for arquivo in sorted(glob.glob("scripts/manager-mundo-*.json")):
    dados = json.load(open(arquivo))
    blocos = []
    if dados.get("confederacoes"):
        blocos = dados["confederacoes"]
    else:
        blocos = [dados]
    for bloco in blocos:
        confed = bloco.get("confederacao") or dados.get("confederacao") or ""
        for liga in bloco.get("ligas") or []:
            vagas = (liga.get("vagas_europeias") or liga.get("vagas_continentais")
                     or liga.get("vagas") or {})
            ligas.append({
                "confederacao": confed,
                "pais": liga["pais"],
                "nome": liga["nome"],
                "nivel": int(liga.get("nivel") or 1),
                "clubes": liga.get("clubes") or [],
                "formato": liga.get("formato") or "",
                "acesso": liga.get("acesso") or "",
                "rebaixamento": liga.get("rebaixamento") or "",
                "vagas": {k: int(v) for k, v in vagas.items() if isinstance(v, (int, float))},
                "criterioContinental": (liga.get("criterio_europeu")
                                        or liga.get("criterio_continental") or ""),
                "fonteUrl": liga.get("fonte_url") or "",
            })
        for cont in bloco.get("continentais") or []:
            nome = NOME_COMP.get(cont["nome"], cont["nome"])
            classificados = []
            for c in cont.get("classificados_ciclo_atual") or cont.get("classificados") or []:
                fase = c.get("fase_entrada") or ""
                # Quem caiu no playoff da Champions não entra nela (caiu pra Europa).
                if nome == "Champions League" and "eliminado" in fase:
                    continue
                # AFC: quem caiu no play-off preliminar não entra.
                if nome.startswith("AFC") and fase.strip().endswith("(play-off)"):
                    continue
                # OFC: só quem chegou aos grupos.
                if nome == "OFC Champions League" and "grupos" not in fase:
                    continue
                fase_norm = fase
                if nome == "Concacaf Champions Cup":
                    fase_norm = "oitavas" if "Oitavas" in fase else "primeira"
                elif nome.startswith("CAF"):
                    fase_norm = "pre2" if "2ª fase" in fase else "pre1"
                elif nome in ("Champions League", "Europa League", "Conference League",
                              "AFC Champions League Elite", "OFC Pro League"):
                    fase_norm = "fase-de-liga"
                elif "grupos" in fase.lower() or "grupo" in fase.lower():
                    fase_norm = "grupos"
                classificados.append({
                    "clube": c["clube"], "pais": c.get("pais") or "",
                    "faseEntrada": fase_norm,
                    "criterio": c.get("criterio") or fase,
                })
            continentais.append({
                "nome": nome,
                "confederacao": cont.get("confederacao") or confed,
                "formatoReal": cont.get("formato_real") or cont.get("formato") or "",
                "classificados": classificados,
            })

# Dedupe ligas por nome (mantém a com mais clubes).
por_nome = {}
for liga in ligas:
    atual = por_nome.get(liga["nome"])
    if not atual or len(liga["clubes"]) > len(atual["clubes"]):
        por_nome[liga["nome"]] = liga
ligas = sorted(por_nome.values(),
               key=lambda l: (l["confederacao"], l["pais"], l["nivel"], l["nome"]))

saida = {"ligas": ligas, "continentais": continentais}
with open("src/utils/managerMundoDados.json", "w") as f:
    json.dump(saida, f, ensure_ascii=False, separators=(",", ":"))

from collections import Counter
print("ligas", len(ligas), "clubes", sum(len(l["clubes"]) for l in ligas))
print(Counter(l["confederacao"] for l in ligas))
for cont in continentais:
    print(cont["nome"], len(cont["classificados"]))
