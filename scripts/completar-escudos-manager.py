#!/usr/bin/env python3
"""Segunda passada dos escudos: variantes de titulo no mundo, correcoes
curadas e limpeza de duplicados (mesmo escudo em dois clubes = um errado)."""
import json, collections, importlib.util, urllib.parse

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

# 1) variantes de titulo pros clubes do mundo sem escudo
mundo = b.clubes_mundo()
faltam = [c for c in sorted(mundo) if c.strip().lower() not in esc and mundo[c][1] in ('UEFA','Concacaf','AFC')]
variantes = {}
for c in faltam:
    for v in (f'{c} F.C.', f'{c} FC', f'{c} (football club)'):
        variantes[v] = c
achados = b.lote_titulos('en', sorted(variantes))
novos = 0
for titulo_pedido, a in achados.items():
    clube = variantes[titulo_pedido]
    # valida contra o nome do clube, nao da variante
    if b.imagem_valida(clube, a[1], a[2]):
        pais, conf = mundo[clube]
        if registra(clube, pais, conf, a, 'en'):
            novos += 1
print('variantes mundo novos:', novos)

# 2) correcoes curadas (artigo certo conhecido)
CURADAS = [
    ('Vitória', 'Brasil', 'Brasil', 'pt', 'Esporte Clube Vitória'),
    ('Arsenal', 'Inglaterra', 'UEFA', 'en', 'Arsenal F.C.'),
    ('Real Madrid', 'Espanha', 'UEFA', 'en', 'Real Madrid CF'),
    ('Liverpool', 'Inglaterra', 'UEFA', 'en', 'Liverpool F.C.'),
    ('Paris Saint-Germain', 'França', 'UEFA', 'en', 'Paris Saint-Germain F.C.'),
    ('Bayern de Munique', 'Alemanha', 'UEFA', 'en', 'FC Bayern Munich'),
    ('Manchester City', 'Inglaterra', 'UEFA', 'en', 'Manchester City F.C.'),
    ('Manchester United', 'Inglaterra', 'UEFA', 'en', 'Manchester United F.C.'),
    ('Chelsea', 'Inglaterra', 'UEFA', 'en', 'Chelsea F.C.'),
    ('Juventus', 'Itália', 'UEFA', 'en', 'Juventus FC'),
    ('Inter de Milão', 'Itália', 'UEFA', 'en', 'Inter Milan'),
    ('Milan', 'Itália', 'UEFA', 'en', 'AC Milan'),
    ('Atlético de Madrid', 'Espanha', 'UEFA', 'en', 'Atlético Madrid'),
    ('Borussia Dortmund', 'Alemanha', 'UEFA', 'en', 'Borussia Dortmund'),
    ('Porto', 'Portugal', 'UEFA', 'en', 'FC Porto'),
    ('Benfica', 'Portugal', 'UEFA', 'en', 'S.L. Benfica'),
    ('Sporting', 'Portugal', 'UEFA', 'en', 'Sporting CP'),
]
for clube, pais, grupo, lang, titulo in CURADAS:
    a = b.lote_titulos(lang, [titulo]).get(titulo)
    if a:
        registra(clube, pais, grupo, a, lang, sobrescreve=True)
        print('curada', clube, a[1])

# 3) duplicados: mesmo URL em 2+ clubes -> fica o de maior casamento de tokens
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

# cobertura recalculada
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
