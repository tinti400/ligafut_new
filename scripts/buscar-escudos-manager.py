#!/usr/bin/env python3
"""Busca escudos oficiais dos clubes do Manager na Wikipedia/Wikimedia.

Fonte: pageimage (imagem da infobox) do artigo do clube — em clube de
futebol é o escudo oficial. Validação pelo nome do arquivo (token do clube
ou escudo/logo/crest/brasão) e rejeição de foto de estádio/torcida/uniforme.
Sem oficial confirmado, o clube fica fora do mapa e a tela usa brasão com
sigla nas cores — nunca escudo inventado.

Saída: scripts/manager-escudos.json (com fonte) e src/utils/escudosClube.ts
"""
import json, glob, re, time, unicodedata, urllib.parse, urllib.request, collections
from concurrent.futures import ThreadPoolExecutor

UA = {'User-Agent': 'ProLigaFC/1.0 (escudos via Wikipedia API)'}
REJEITA = ('estadio', 'stadium', 'arena', 'torcida', 'fans', 'uniforme', 'kit',
           'camisa', 'shirt', 'jogo', 'match', 'treino', 'training', 'sede',
           'mapa', 'map', 'bandeira', 'flag', 'trofeu', 'trophy', 'copa_do',
           'world_cup', 'player', 'jogador', 'equipe', 'team_photo', 'squad')
MARCA = ('escudo', 'logo', 'crest', 'brasao', 'badge', 'emblema', 'shield', 'fc', 'cf', 'sc', 'ec', 'club', 'clube')

def norm(s):
    s = unicodedata.normalize('NFKD', s or '')
    return ''.join(c for c in s if not unicodedata.combining(c)).lower()

def tokens(nome):
    base = re.sub(r'\(.*?\)', '', nome)
    base = re.sub(r'[-/]', ' ', base)
    return [t for t in norm(base).split() if len(t) >= 3 and t not in
            ('futebol', 'clube', 'club', 'de', 'do', 'da', 'dos', 'das', 'football', 'soccer')]

def api(lang, params):
    url = f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode(params)
    for tentativa in range(3):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.loads(r.read().decode())
        except Exception as e:
            if tentativa == 2:
                print('  api erro', lang, e)
                return {}
            time.sleep(2)

MARCA_FORTE = ('escudo', 'logo', 'crest', 'brasao', 'badge', 'emblema', 'shield')
def imagem_valida(clube, arquivo, titulo=''):
    a = norm(arquivo).replace('_', ' ')
    if any(r in a.replace(' ', '_') for r in REJEITA):
        return False
    # foto jpg so entra se o arquivo se declara escudo/logo (senao e cidade/estadio)
    if a.rsplit('.', 1)[-1] in ('jpg', 'jpeg') and not any(m in a for m in MARCA_FORTE):
        return False
    toks = tokens(clube)
    tem_token = bool(toks) and any(t in a for t in toks)
    tem_marca = any(m in a for m in MARCA_FORTE)
    tem_sigla = any(re.search(r'\b' + s + r'\b', a) for s in ('fc', 'ec', 'sc', 'cf', 'clube', 'club', 'futebol', 'football', 'futbol'))
    if tem_marca and (tem_token or tem_sigla):
        return True
    if tem_token and tem_sigla:
        return True
    # arquivo so com nome do clube em png/svg e artigo de clube
    t = norm(titulo)
    if tem_token and a.rsplit('.', 1)[-1] in ('png', 'svg') and any(x in t for x in ('clube', 'club', 'futebol', 'football', 'futbol', 'esporte')):
        return True
    return False

def limpa_url(u):
    return u.split('?')[0] if u else u

def lote_titulos(lang, clubes):
    """clubes: lista de nomes. Retorna {nome: (url, arquivo, titulo)}"""
    achados = {}
    for i in range(0, len(clubes), 50):
        lote = clubes[i:i + 50]
        d = api(lang, {'action': 'query', 'prop': 'pageimages',
                       'piprop': 'thumbnail|name', 'pithumbsize': '500',
                       'format': 'json', 'titles': '|'.join(lote), 'redirects': '1'})
        q = d.get('query', {})
        # mapa titulo final -> nome pedido
        destino = {}
        for n in q.get('normalized', []):
            destino[n['to']] = n['from']
        for r in q.get('redirects', []):
            destino[r['to']] = destino.get(r['from'], r['from'])
        for p in q.get('pages', {}).values():
            if 'thumbnail' not in p:
                continue
            pedido = destino.get(p['title'], p['title'])
            if pedido not in lote:
                # título idêntico ao pedido sem normalização
                pedido = next((c for c in lote if norm(c) == norm(p['title'])), None)
                if not pedido:
                    continue
            arq = p.get('pageimage', '')
            if imagem_valida(pedido, arq, p['title']):
                achados[pedido] = (limpa_url(p['thumbnail']['source']), arq, p['title'])
        time.sleep(0.3)
    return achados

def busca(lang, clube, pais=''):
    termos = [f'{clube} futebol clube', f'{clube} {pais} football club'.strip(), clube]
    toks = tokens(clube)
    for termo in termos:
        d = api(lang, {'action': 'query', 'generator': 'search',
                       'gsrsearch': termo, 'gsrlimit': '5', 'prop': 'pageimages',
                       'piprop': 'thumbnail|name', 'pithumbsize': '500',
                       'format': 'json', 'redirects': '1'})
        paginas = sorted(d.get('query', {}).get('pages', {}).values(),
                         key=lambda p: p.get('index', 99))
        for p in paginas:
            if 'thumbnail' not in p:
                continue
            titulo_n = norm(p['title'])
            junto = titulo_n + ' ' + norm(p.get('pageimage', '')).replace('_', ' ')
            if toks and not all(t in junto for t in toks):
                continue
            if any(x in titulo_n for x in ('campeonato', 'temporada', 'season', 'lista', 'list of', 'estadio', 'stadium')):
                continue
            arq_n = norm(p.get('pageimage', ''))
            if not any(x in titulo_n for x in ('clube', 'club', 'futebol', 'football', 'futbol', 'esporte', 'deportivo', 'atletico', 'sociedade', 'associacao', 'gremio', 'sport')) and not any(m in arq_n for m in MARCA_FORTE):
                continue
            arq = p.get('pageimage', '')
            if imagem_valida(clube, arq, p['title']):
                return (limpa_url(p['thumbnail']['source']), arq, p['title'])
        time.sleep(0.2)
    return None

def clubes_brasil():
    clubs = {}
    def walk(o):
        if isinstance(o, dict):
            if 'clube' in o and isinstance(o['clube'], str) and ('jogadores' in o or 'cores' in o):
                clubs.setdefault(o['clube'], 'Brasil')
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for x in o:
                walk(x)
    for f in glob.glob('scripts/manager-regionais-*.json') + glob.glob('scripts/manager-elencos-fonte-*.json'):
        walk(json.load(open(f)))
    return clubs

def clubes_sulamerica():
    clubs = {}
    for f in glob.glob('scripts/manager-sulamerica-*.json'):
        if 'cores' in f:
            continue
        d = json.load(open(f))
        for pais in d.get('paises', []):
            nome_pais = pais.get('pais', '')
            def walk(o):
                if isinstance(o, dict):
                    if 'clube' in o and isinstance(o['clube'], str):
                        clubs.setdefault(o['clube'], nome_pais)
                    for v in o.values():
                        walk(v)
                elif isinstance(o, list):
                    for x in o:
                        walk(x)
            walk(pais)
    return clubs

def clubes_mundo():
    d = json.load(open('src/utils/managerMundoDados.json'))
    clubs = {}
    for l in d['ligas']:
        for cl in l['clubes']:
            clubs.setdefault(cl, (l['pais'], l['confederacao']))
    return clubs

def main():
    resultado = {}   # chave minuscula -> registro
    cobertura = collections.Counter()
    total = collections.Counter()

    def registra(clube, pais, grupo, achado, lang):
        chave = clube.strip().lower()
        if chave in resultado:
            return
        url, arq, titulo = achado
        resultado[chave] = {'clube': clube, 'pais': pais, 'grupo': grupo,
                            'url': url, 'arquivo': arq,
                            'fonte': f'https://{lang}.wikipedia.org/wiki/' + urllib.parse.quote(titulo.replace(' ', '_'))}

    # 1) Brasil — pt, lote + busca de reserva
    br = clubes_brasil()
    total['Brasil'] = len(br)
    achados = lote_titulos('pt', sorted(br))
    for clube, a in achados.items():
        registra(clube, 'Brasil', 'Brasil', a, 'pt')
    faltam = [c for c in sorted(br) if c.strip().lower() not in resultado]
    print(f'Brasil lote: {len(br)-len(faltam)}/{len(br)}; buscando {len(faltam)}')
    with ThreadPoolExecutor(10) as ex:
        for clube, a in zip(faltam, ex.map(lambda c: busca('pt', c, 'Brasil') or busca('en', c, 'Brazil'), faltam)):
            if a:
                registra(clube, 'Brasil', 'Brasil', a, 'pt')
    cobertura['Brasil'] = sum(1 for r in resultado.values() if r['grupo'] == 'Brasil')
    print(f"Brasil final: {cobertura['Brasil']}/{len(br)}")

    # 2) América do Sul — es/pt lote + busca
    sa = clubes_sulamerica()
    total['America do Sul'] = len(sa)
    for lang in ('es', 'pt', 'en'):
        pendentes = [c for c in sorted(sa) if c.strip().lower() not in resultado]
        if not pendentes:
            break
        for clube, a in lote_titulos(lang, pendentes).items():
            registra(clube, sa[clube], 'America do Sul', a, lang)
    faltam = [c for c in sorted(sa) if c.strip().lower() not in resultado]
    print(f"América do Sul lote: {len(sa)-len(faltam)}/{len(sa)}; buscando {len(faltam)}")
    with ThreadPoolExecutor(10) as ex:
        for clube, a in zip(faltam, ex.map(lambda c: busca('es', c, sa[c]) or busca('en', c, sa[c]), faltam)):
            if a:
                registra(clube, sa[clube], 'America do Sul', a, 'es')
    cobertura['America do Sul'] = sum(1 for r in resultado.values() if r['grupo'] == 'America do Sul')
    print(f"América do Sul final: {cobertura['America do Sul']}/{len(sa)}")

    # 3) Mundo — en lote (sem busca individual: volume)
    mundo = clubes_mundo()
    por_conf = collections.Counter(v[1] for v in mundo.values())
    for conf, n in por_conf.items():
        total[conf] = n
    pendentes = [c for c in sorted(mundo) if c.strip().lower() not in resultado]
    for clube, a in lote_titulos('en', pendentes).items():
        pais, conf = mundo[clube]
        registra(clube, pais, conf, a, 'en')
    faltam_mundo = [c for c in sorted(mundo) if c.strip().lower() not in resultado]
    print(f'mundo lote ok; buscando {len(faltam_mundo)}')
    def busca_mundo(c):
        pais, conf = mundo[c]
        return busca('en', c, pais)
    with ThreadPoolExecutor(12) as ex:
        for clube, a in zip(faltam_mundo, ex.map(busca_mundo, faltam_mundo)):
            if a:
                pais, conf = mundo[clube]
                registra(clube, pais, conf, a, 'en')
    for conf in por_conf:
        cobertura[conf] = sum(1 for r in resultado.values() if r['grupo'] == conf)
        print(f'{conf}: {cobertura[conf]}/{por_conf[conf]}')

    json.dump({'cobertura': dict(cobertura), 'total': dict(total),
               'escudos': resultado},
              open('scripts/manager-escudos.json', 'w'), ensure_ascii=False, indent=1)

    linhas = [
        '// Escudos oficiais dos clubes do Manager, buscados na Wikipedia/Wikimedia',
        '// (imagem da infobox do artigo do clube) por scripts/buscar-escudos-manager.py.',
        '// Fonte de cada um registrada em scripts/manager-escudos.json.',
        '// Clube sem escudo oficial confirmado fica fora daqui: a tela usa brasão',
        '// com sigla nas cores do clube — nunca escudo inventado.',
        '',
        'export const ESCUDOS_OFICIAIS: Record<string, string> = {',
    ]
    for chave in sorted(resultado):
        r = resultado[chave]
        linhas.append(f"  {json.dumps(chave, ensure_ascii=False)}: {json.dumps(r['url'])}, // {r['clube']} ({r['pais']})")
    linhas.append('}')
    linhas.append('')
    open('src/utils/escudosClube.ts', 'w').write('\n'.join(linhas))
    print('total escudos:', len(resultado))

if __name__ == '__main__':
    main()
