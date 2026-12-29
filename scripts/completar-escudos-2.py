#!/usr/bin/env python3
"""Terceira passada: pt.wikipedia tem escudos europeus que a en nao expoe
(non-free). Busca UEFA sem escudo + brasileiros restantes na pt."""
import json, collections, importlib.util, urllib.parse
from concurrent.futures import ThreadPoolExecutor

spec = importlib.util.spec_from_file_location('b', 'scripts/buscar-escudos-manager.py')
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

d = json.load(open('scripts/manager-escudos.json'))
esc = d['escudos']

def registra(clube, pais, grupo, achado, lang, sobrescreve=False):
    chave = clube.strip().lower()
    if chave in esc and not sobrescreve:
        return False
    url, arq, titulo = achado
    esc[chave] = {'clube': clube, 'pais': pais, 'grupo': grupo, 'url': url,
                  'arquivo': arq,
                  'fonte': f'https://{lang}.wikipedia.org/wiki/' + urllib.parse.quote(titulo.replace(' ', '_'))}
    return True

CURADAS_PT = [
    ('Arsenal', 'Inglaterra', 'Arsenal Football Club'),
    ('Real Madrid', 'Espanha', 'Real Madrid Club de Fútbol'),
    ('Liverpool', 'Inglaterra', 'Liverpool Football Club'),
    ('Manchester City', 'Inglaterra', 'Manchester City Football Club'),
    ('Manchester United', 'Inglaterra', 'Manchester United Football Club'),
    ('Chelsea', 'Inglaterra', 'Chelsea Football Club'),
    ('Atlético de Madrid', 'Espanha', 'Club Atlético de Madrid'),
    ('Porto', 'Portugal', 'Futebol Clube do Porto'),
    ('Benfica', 'Portugal', 'Sport Lisboa e Benfica'),
    ('Sporting', 'Portugal', 'Sporting Clube de Portugal'),
    ('Paris Saint-Germain', 'França', 'Paris Saint-Germain Football Club'),
    ('Bayern de Munique', 'Alemanha', 'FC Bayern München'),
]
for clube, pais, titulo in CURADAS_PT:
    a = b.lote_titulos('pt', [titulo]).get(titulo)
    if a:
        registra(clube, pais, 'UEFA', a, 'pt', sobrescreve=True)
        print('curada pt', clube, a[1])

mundo = b.clubes_mundo()
faltam_uefa = [c for c in sorted(mundo) if c.strip().lower() not in esc and mundo[c][1] == 'UEFA']
print('UEFA sem escudo, buscando na pt:', len(faltam_uefa))
with ThreadPoolExecutor(12) as ex:
    for clube, a in zip(faltam_uefa, ex.map(lambda c: b.busca('pt', c, mundo[c][0]), faltam_uefa)):
        if a:
            registra(clube, mundo[clube][0], 'UEFA', a, 'pt')

br = b.clubes_brasil()
faltam_br = [c for c in sorted(br) if c.strip().lower() not in esc]
print('Brasil sem escudo, buscando de novo:', len(faltam_br))
with ThreadPoolExecutor(12) as ex:
    for clube, a in zip(faltam_br, ex.map(lambda c: b.busca('pt', c, 'Brasil'), faltam_br)):
        if a:
            registra(clube, 'Brasil', 'Brasil', a, 'pt')

# duplicados de novo
por = collections.defaultdict(list)
for k, r in esc.items():
    por[r['url']].append(k)
removidos = []
for url, chaves in por.items():
    if len(chaves) < 2:
        continue
    def score(k):
        r = esc[k]
        junto = b.norm(r['arquivo'] + ' ' + r['fonte']).replace('_', ' ')
        toks = b.tokens(r['clube'])
        return (sum(1 for t in toks if t in junto), len(toks))
    chaves.sort(key=score, reverse=True)
    for k in chaves[1:]:
        removidos.append(esc[k]['clube'])
        del esc[k]
print('duplicados removidos:', removidos)

cob = collections.Counter(r['grupo'] for r in esc.values())
d['cobertura'] = dict(cob)
json.dump(d, open('scripts/manager-escudos.json', 'w'), ensure_ascii=False, indent=1)
linhas = [
    '// Escudos oficiais dos clubes do Manager, buscados na Wikipedia/Wikimedia',
    '// (imagem da infobox do artigo do clube) por scripts/buscar-escudos-manager.py.',
    '// Fonte de cada um registrada em scripts/manager-escudos.json.',
    '// Clube sem escudo oficial confirmado fica fora daqui: a tela usa brasão',
    '// com sigla nas cores do clube — nunca escudo inventado.',
    '',
    'export const ESCUDOS_OFICIAIS: Record<string, string> = {',
]
for chave in sorted(esc):
    r = esc[chave]
    linhas.append(f"  {json.dumps(chave, ensure_ascii=False)}: {json.dumps(r['url'])}, // {r['clube']} ({r['pais']})")
linhas += ['}', '']
open('src/utils/escudosClube.ts', 'w').write('\n'.join(linhas))
print('cobertura', dict(cob), 'total', len(esc))
