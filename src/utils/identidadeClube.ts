// Identidade do clube compartilhada entre Master Liga e ProLiga Manager:
// cores reais, lema conhecido e escudo já cadastrado na plataforma.
// Sem escudo cadastrado, a tela usa brasão neutro com sigla nas cores do
// clube — nunca um escudo oficial inventado.


// Escudos oficiais dos clubes do Manager, buscados na Wikipedia/Wikimedia
// (imagem da infobox do artigo do clube) por scripts/buscar-escudos-manager.py.
// Fonte de cada um registrada em scripts/manager-escudos.json.
// Clube sem escudo oficial confirmado fica fora daqui: a tela usa brasão
// com sigla nas cores do clube — nunca escudo inventado.

export const ESCUDOS_OFICIAIS: Record<string, string> = {
  "07 vestur": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/07-Vestur-Logo.svg/500px-07-Vestur-Logo.svg.png", // 07 Vestur (Ilhas Faroe)
  "1. fc kaiserslautern": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Logo_1_FC_Kaiserslautern.svg/500px-Logo_1_FC_Kaiserslautern.svg.png", // 1. FC Kaiserslautern (Alemanha)
  "1. fc köln": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/1._FC_Koeln_Logo_2014%E2%80%93.svg/500px-1._FC_Koeln_Logo_2014%E2%80%93.svg.png", // 1. FC Köln (Alemanha)
  "1. fc magdeburg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/1._FC_Magdeburg.svg/500px-1._FC_Magdeburg.svg.png", // 1. FC Magdeburg (Alemanha)
  "1. fc nürnberg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/1._FC_N%C3%BCrnberg_logo.svg/500px-1._FC_N%C3%BCrnberg_logo.svg.png", // 1. FC Nürnberg (Alemanha)
  "1º de agosto": "https://upload.wikimedia.org/wikipedia/en/d/d3/CD_Primeiro_de_Agosto_%28logo%29.png", // 1º de Agosto (Angola)
  "2 de mayo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Escudo_Oficial_del_Club_2_de_Mayo_de_Paraguay.svg/500px-Escudo_Oficial_del_Club_2_de_Mayo_de_Paraguay.svg.png", // 2 de Mayo (Paraguai)
  "abb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/ABB_logo.svg/500px-ABB_logo.svg.png", // ABB (Bolívia)
  "abc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/ABC_FC_%28E%29_-_RN.svg/500px-ABC_FC_%28E%29_-_RN.svg.png", // ABC (Brasil)
  "aberdeen": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Shield_of_the_University_of_Aberdeen.svg/500px-Shield_of_the_University_of_Aberdeen.svg.png", // Aberdeen (Escócia)
  "ac oulu": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/AC_Oulu_logo.svg/500px-AC_Oulu_logo.svg.png", // AC Oulu (Finlândia)
  "academia quintana": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Academia_Quintana_logo.svg/500px-Academia_Quintana_logo.svg.png", // Academia Quintana (Porto Rico)
  "academy sc": "https://upload.wikimedia.org/wikipedia/commons/0/02/West_African_Football_Academy_logo.png", // Academy SC (Ilhas Cayman)
  "académico de viseu": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/A.C._Viseu.svg/500px-A.C._Viseu.svg.png", // Académico de Viseu (Portugal)
  "adana demirspor": "https://thumb.wikimedia.org/wikipedia/en/thumb/d/d1/Adana_Demirspor_logo.png/500px-Adana_Demirspor_logo.png", // Adana Demirspor (Turquia)
  "adelaide united": "https://thumb.wikimedia.org/wikipedia/en/thumb/7/71/Adelaide_United_Football_Club_logo.svg/500px-Adelaide_United_Football_Club_logo.svg.png", // Adelaide United (Austrália)
  "ado den haag": "https://upload.wikimedia.org/wikipedia/pt/9/96/ADO_Den_Haag.png", // ADO Den Haag (Holanda)
  "adt": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/ADT_Security_Services_Logo.svg/500px-ADT_Security_Services_Logo.svg.png", // ADT (Peru)
  "ael limassol": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/AEL_Limassol_logo.svg/500px-AEL_Limassol_logo.svg.png", // AEL Limassol (Chipre)
  "ahed": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Al_Ahed_FC_logo_%282023%29.svg/500px-Al_Ahed_FC_logo_%282023%29.svg.png", // Ahed (Líbano)
  "aik": "https://upload.wikimedia.org/wikipedia/pt/e/ed/AIK_logo.png", // AIK (Suécia)
  "aimoré": "https://upload.wikimedia.org/wikipedia/pt/c/c8/CEAimor%C3%A9.png", // Aimoré (Brasil)
  "ajax": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Logo_AFC_Ajax_%281928-1991%2C_2025-%29.png/500px-Logo_AFC_Ajax_%281928-1991%2C_2025-%29.png", // Ajax (Holanda)
  "ajman": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/Logo-Ajman.svg/500px-Logo-Ajman.svg.png", // Ajman (Emirados Árabes Unidos)
  "aktobe": "https://upload.wikimedia.org/wikipedia/pt/7/78/FC_Aktobe_Logo.png", // Aktobe (Cazaquistão)
  "al andalus": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Radio_al_Andalus_Logo.svg/500px-Radio_al_Andalus_Logo.svg.png", // Al Andalus (Líbia)
  "al ittihad tripoli": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Ittihad-club-tripoli-logo.svg/500px-Ittihad-club-tripoli-logo.svg.png", // Al Ittihad Tripoli (Líbia)
  "al nasr": "https://thumb.wikimedia.org/wikipedia/en/thumb/9/96/Al-Nasr_SC_%28Dubai%29_logo.svg/500px-Al-Nasr_SC_%28Dubai%29_logo.svg.png", // Al Nasr (Emirados Árabes Unidos)
  "al sadd": "https://thumb.wikimedia.org/wikipedia/en/thumb/c/c1/Al_Sadd_SC_logo.svg/500px-Al_Sadd_SC_logo.svg.png", // Al Sadd (Catar)
  "al-fateh": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Al_Fateh_SC_Logo.svg/500px-Al_Fateh_SC_Logo.svg.png", // Al-Fateh (Arábia Saudita)
  "al-hazem": "https://thumb.wikimedia.org/wikipedia/en/thumb/a/ab/Al-Hazem_FC_Logo.svg/500px-Al-Hazem_FC_Logo.svg.png", // Al-Hazem (Arábia Saudita)
  "al-hilal": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Al_Hilal_SFC_Logo.svg/500px-Al_Hilal_SFC_Logo.svg.png", // Al-Hilal (Arábia Saudita)
  "al-najma": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Al-Najmah_SC_Logo.svg/500px-Al-Najmah_SC_Logo.svg.png", // Al-Najma (Arábia Saudita)
  "al-nassr": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Nassr_FC_Logo.svg/500px-Nassr_FC_Logo.svg.png", // Al-Nassr (Arábia Saudita)
  "al-qadsiah": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/Al-Qadsiah_Logo.svg/500px-Al-Qadsiah_Logo.svg.png", // Al-Qadsiah (Arábia Saudita)
  "al-riyadh": "https://thumb.wikimedia.org/wikipedia/en/thumb/2/2d/Al_Shabab_FC_%28Riyadh%29.svg/500px-Al_Shabab_FC_%28Riyadh%29.svg.png", // Al-Riyadh (Arábia Saudita)
  "al-sailiya": "https://thumb.wikimedia.org/wikipedia/en/thumb/1/1c/Al-Sailiya_SC_new_logo.svg/500px-Al-Sailiya_SC_new_logo.svg.png", // Al-Sailiya (Catar)
  "alanyaspor": "https://upload.wikimedia.org/wikipedia/pt/2/29/Alanyaspor_logo.png", // Alanyaspor (Turquia)
  "alavés": "https://thumb.wikimedia.org/wikipedia/en/thumb/f/f8/Deportivo_Alaves_logo_%282020%29.svg/500px-Deportivo_Alaves_logo_%282020%29.svg.png", // Alavés (Espanha)
  "albion": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Escudo_Albion_2027.png/500px-Escudo_Albion_2027.png", // Albion (Uruguai)
  "albirex niigata": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Oisix_Niigata_Albirex_Baseball_Club_logo.svg/500px-Oisix_Niigata_Albirex_Baseball_Club_logo.svg.png", // Albirex Niigata (Japão)
  "aldosivi": "https://upload.wikimedia.org/wikipedia/pt/e/e4/CAAldosivi.png", // Aldosivi (Argentina)
  "alga bishkek": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/FK_Alga_Bishkek_Logo.svg/500px-FK_Alga_Bishkek_Logo.svg.png", // Alga Bishkek (Quirguistão)
  "alianza": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Alianza_Popular_%28logo%2C_1983-89%29.svg/500px-Alianza_Popular_%28logo%2C_1983-89%29.svg.png", // Alianza (Colômbia)
  "alianza atlético": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Logo_del_Club_Alianza_Atl%C3%A9tico_de_Sullana.svg/500px-Logo_del_Club_Alianza_Atl%C3%A9tico_de_Sullana.svg.png", // Alianza Atlético (Peru)
  "alianza fc": "https://upload.wikimedia.org/wikipedia/commons/2/2f/Alianza_FC_%28El_Salvador%29_logo.png", // Alianza FC (Panamá)
  "alianza lima": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Escudo_Alianza_Lima.svg/500px-Escudo_Alianza_Lima.svg.png", // Alianza Lima (Peru)
  "aliança nacional": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Alian%C3%A7a_Nacional_LGBTI_Logo.png/500px-Alian%C3%A7a_Nacional_LGBTI_Logo.png", // Aliança Nacional (São Tomé e Príncipe)
  "almere city": "https://upload.wikimedia.org/wikipedia/pt/8/86/Almere_City_FC_logo.PNG", // Almere City (Holanda)
  "almería": "https://thumb.wikimedia.org/wikipedia/en/thumb/4/4a/UD_Almeria_logo.svg/500px-UD_Almeria_logo.svg.png", // Almería (Espanha)
  "altamira": "https://thumb.wikimedia.org/wikipedia/pt/thumb/d/de/Escudo_Altamira.png/500px-Escudo_Altamira.png", // Altamira (Brasil)
  "aluminij": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Aluminij_Industries_Logo_Mark.png/500px-Aluminij_Industries_Logo_Mark.png", // Aluminij (Eslovênia)
  "alverca": "https://upload.wikimedia.org/wikipedia/pt/f/f5/F.C._Alverca_logo.png", // Alverca (Portugal)
  "always ready": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Always_Ready_Oficial_2027.png/500px-Always_Ready_Oficial_2027.png", // Always Ready (Bolívia)
  "amazonas": "https://upload.wikimedia.org/wikipedia/pt/7/74/AmazonasFC.png", // Amazonas (Brasil)
  "america-rj": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/America_Football_Club_%28Rio_de_Janeiro%2C_Brazil%29_logo.svg/500px-America_Football_Club_%28Rio_de_Janeiro%2C_Brazil%29_logo.svg.png", // America-RJ (Brasil)
  "americano": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Americano_Futebol_Clube_logo.svg/500px-Americano_Futebol_Clube_logo.svg.png", // Americano (Brasil)
  "amiens": "https://upload.wikimedia.org/wikipedia/pt/8/80/Amiens_Sporting_Club_Football.png", // Amiens (França)
  "américa de cali": "https://thumb.wikimedia.org/wikipedia/pt/thumb/7/77/Am%C3%A9rica_de_Cali_logo.svg/500px-Am%C3%A9rica_de_Cali_logo.svg.png", // América de Cali (Colômbia)
  "américa de morrinhos": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/America_FC_%28GO%29.svg/500px-America_FC_%28GO%29.svg.png", // América de Morrinhos (Brasil)
  "américa-mg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Am%C3%A9rica_Futebol_Clube_%28Belo_Horizonte%2C_Minas_Gerais%29_logo.svg/500px-Am%C3%A9rica_Futebol_Clube_%28Belo_Horizonte%2C_Minas_Gerais%29_logo.svg.png", // América-MG (Brasil)
  "anderlecht": "https://upload.wikimedia.org/wikipedia/pt/4/4f/RSC_Anderlecht_logo.png", // Anderlecht (Bélgica)
  "andorra": "https://upload.wikimedia.org/wikipedia/commons/f/fb/FC_Andorra_logo.png", // Andorra (Espanha)
  "andraus": "https://upload.wikimedia.org/wikipedia/commons/1/1c/Clube_Andraus_Brasil_Ltda_%282019%29.png", // Andraus (Brasil)
  "angers": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f6/Angers_Sporting_Club_de_l%27Ouest_logo.svg/500px-Angers_Sporting_Club_de_l%27Ouest_logo.svg.png", // Angers (França)
  "ankara keçiörengücü": "https://upload.wikimedia.org/wikipedia/pt/2/23/Logo-ankara-keciorengucu.png", // Ankara Keçiörengücü (Turquia)
  "antigua gfc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Antigua_GFC_LOGO.jpg/500px-Antigua_GFC_LOGO.jpg", // Antigua GFC (Guatemala)
  "anápolis": "https://upload.wikimedia.org/wikipedia/pt/8/85/An%C3%A1polis-GO_%28BRA%29.png", // Anápolis (Brasil)
  "apafut": "https://upload.wikimedia.org/wikipedia/pt/2/27/EscudoApafut.png", // Apafut (Brasil)
  "apoel": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/APOEL_%28logo_with_stars%29.svg/500px-APOEL_%28logo_with_stars%29.svg.png", // APOEL (Chipre)
  "apollon limassol": "https://upload.wikimedia.org/wikipedia/pt/4/4d/Apollon_Limassol_logo.png", // Apollon Limassol (Chipre)
  "ararat-armenia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/FC_Ararat-Armenia_logo.svg/500px-FC_Ararat-Armenia_logo.svg.png", // Ararat-Armenia (Armênia)
  "araucária": "https://upload.wikimedia.org/wikipedia/pt/9/92/Arauc%C3%A1riaEC.png", // Araucária (Brasil)
  "araxá": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Araxa_EC_-_MG.svg/500px-Araxa_EC_-_MG.svg.png", // Araxá (Brasil)
  "argentinos juniors": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Asociaci%C3%B3n_Atl%C3%A9tica_Argentinos_Juniors_logo.svg/500px-Asociaci%C3%B3n_Atl%C3%A9tica_Argentinos_Juniors_logo.svg.png", // Argentinos Juniors (Argentina)
  "argeș pitești": "https://upload.wikimedia.org/wikipedia/pt/7/70/FC-Arges-Pitesti.png", // Argeș Pitești (Romênia)
  "aris thessaloniki": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Aris_Salonique_%28ancien_logo%29.svg/500px-Aris_Salonique_%28ancien_logo%29.svg.png", // Aris Thessaloniki (Grécia)
  "arminia bielefeld": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Arminia_Bielefeld_Logo_2021%E2%80%93.svg/500px-Arminia_Bielefeld_Logo_2021%E2%80%93.svg.png", // Arminia Bielefeld (Alemanha)
  "arsenal": "https://thumb.wikimedia.org/wikipedia/pt/thumb/5/53/Arsenal_FC.svg/500px-Arsenal_FC.svg.png", // Arsenal (Inglaterra)
  "as bng": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/BNG_Bank_logo_2024.svg/500px-BNG_Bank_logo_2024.svg.png", // AS BNG (Congo)
  "as dragon": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/House_of_the_dragon_logo.png/500px-House_of_the_dragon_logo.png", // AS Dragon (Taiti (Polinésia Francesa))
  "as far": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/AS_FAR_logo.png/500px-AS_FAR_logo.png", // AS FAR (Marrocos)
  "as garde nationale": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Logo_de_la_Garde_Nationale_Fran%C3%A7aise_%282016%29.svg/500px-Logo_de_la_Garde_Nationale_Fran%C3%A7aise_%282016%29.svg.png", // AS Garde Nationale (Mauritânia)
  "as monaco": "https://thumb.wikimedia.org/wikipedia/pt/thumb/5/53/AS_Monaco_FC_logo.svg/500px-AS_Monaco_FC_logo.svg.png", // AS Monaco (Mônaco)
  "as sonabel": "https://upload.wikimedia.org/wikipedia/en/2/2f/AS_SONABEL_%28logo%29.png", // AS SONABEL (Burkina Faso)
  "asa": "https://upload.wikimedia.org/wikipedia/pt/f/fd/AsasFC.png", // ASA (Brasil)
  "aso chlef": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/ASO_Chlef_Logo.svg/500px-ASO_Chlef_Logo.svg.png", // ASO Chlef (Argélia)
  "assabah": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Assabah-logo.jpg/500px-Assabah-logo.jpg", // Assabah (Líbia)
  "astana": "https://upload.wikimedia.org/wikipedia/pt/8/8e/AstanaFC_2020.png", // Astana (Cazaquistão)
  "atert bissen": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/FC_Atert_Bissen_Logo.svg/500px-FC_Atert_Bissen_Logo.svg.png", // Atert Bissen (Luxemburgo)
  "athletic bilbao": "https://upload.wikimedia.org/wikipedia/pt/9/90/Athletic_Club_de_Bilbao.png", // Athletic Bilbao (Espanha)
  "athletico-pr": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Club_Athletico_Paranaense_logo.svg/500px-Club_Athletico_Paranaense_logo.svg.png", // Athletico-PR (Brasil)
  "atlante": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Atlante_FC_2022_Logo.svg/500px-Atlante_FC_2022_Logo.svg.png", // Atlante (México)
  "atlas": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/F%C3%BAtbol_Club_Atlas.svg/500px-F%C3%BAtbol_Club_Atlas.svg.png", // Atlas (México)
  "atlético bucaramanga": "https://thumb.wikimedia.org/wikipedia/pt/thumb/8/8f/Club_Atl%C3%A9tico_Bucaramanga_logo.svg/500px-Club_Atl%C3%A9tico_Bucaramanga_logo.svg.png", // Atlético Bucaramanga (Colômbia)
  "atlético cearense": "https://upload.wikimedia.org/wikipedia/pt/2/2d/FCAtl%C3%A9ticoCearense.png", // Atlético Cearense (Brasil)
  "atlético de alagoinhas": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/AA_Alagoinhas_-_BA.svg/500px-AA_Alagoinhas_-_BA.svg.png", // Atlético de Alagoinhas (Brasil)
  "atlético de madrid": "https://thumb.wikimedia.org/wikipedia/pt/thumb/c/c1/Atletico_Madrid_logo.svg/500px-Atletico_Madrid_logo.svg.png", // Atlético de Madrid (Espanha)
  "atlético grau": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Escudo_club_atletico_grau.png/500px-Escudo_club_atletico_grau.png", // Atlético Grau (Peru)
  "atlético nacional": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Atletico_Nacional_Logo.svg/500px-Atletico_Nacional_Logo.svg.png", // Atlético Nacional (Colômbia)
  "atlético paraense": "https://upload.wikimedia.org/wikipedia/pt/3/39/Clube_Atl%C3%A9tico_Paraense.png", // Atlético Paraense (Brasil)
  "atlético tubarão": "https://upload.wikimedia.org/wikipedia/pt/b/bb/Atl%C3%A9tico_Tubar%C3%A3o-SC.png", // Atlético Tubarão (Brasil)
  "atlético tucumán": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/Atletico_tucuman_nuevo2.svg/500px-Atletico_tucuman_nuevo2.svg.png", // Atlético Tucumán (Argentina)
  "atlético vega real": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Atl%C3%A9tico_Vega_Real_new_logo.png/500px-Atl%C3%A9tico_Vega_Real_new_logo.png", // Atlético Vega Real (República Dominicana)
  "atlético-go": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Atl%C3%A9tico_Goianiense_logo_%28sem_estrelas%29.png/500px-Atl%C3%A9tico_Goianiense_logo_%28sem_estrelas%29.png", // Atlético-GO (Brasil)
  "atlético-mg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/27/Clube_Atl%C3%A9tico_Mineiro_logo.svg/500px-Clube_Atl%C3%A9tico_Mineiro_logo.svg.png", // Atlético-MG (Brasil)
  "atromitos": "https://thumb.wikimedia.org/wikipedia/en/thumb/6/6e/Atromitos_F.C._logo.svg/500px-Atromitos_F.C._logo.svg.png", // Atromitos (Grécia)
  "atyrau": "https://upload.wikimedia.org/wikipedia/pt/3/3c/FC_Atyrau_Logo.png", // Atyrau (Cazaquistão)
  "auckland fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Auckland_FC_logo.svg/500px-Auckland_FC_logo.svg.png", // Auckland FC (Austrália)
  "auckland united": "https://thumb.wikimedia.org/wikipedia/en/thumb/1/1c/Auckland_United_Football_Club_logo.svg/500px-Auckland_United_Football_Club_logo.svg.png", // Auckland United (Nova Zelândia)
  "audax rio": "https://upload.wikimedia.org/wikipedia/pt/2/2a/Escudo_Audax_Rio_2017.png", // Audax Rio (Brasil)
  "austin fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Austin_Bold_FC_logo.svg/500px-Austin_Bold_FC_logo.svg.png", // Austin FC (Estados Unidos/Canadá)
  "austria wien": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/FK_Austria_Wien_Logo.png/500px-FK_Austria_Wien_Logo.png", // Austria Wien (Áustria)
  "avaí": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Ava%C3%AD_Futebol_Clube_logo.svg/500px-Ava%C3%AD_Futebol_Clube_logo.svg.png", // Avaí (Brasil)
  "avenida": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Esporte_Clube_Avenida.svg/500px-Esporte_Clube_Avenida.svg.png", // Avenida (Brasil)
  "avs": "https://upload.wikimedia.org/wikipedia/pt/4/42/AVS_Futebol_SAD_logo.png", // AVS (Portugal)
  "aymorés": "https://upload.wikimedia.org/wikipedia/commons/d/d8/Sport_Club_Aymor%C3%A9s_logo.png", // Aymorés (Brasil)
  "ayr united": "https://upload.wikimedia.org/wikipedia/pt/6/67/Ayr_United_FC.png", // Ayr United (Escócia)
  "azuriz": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Azuriz_FC.png/500px-Azuriz_FC.png", // Azuriz (Brasil)
  "bagé": "https://upload.wikimedia.org/wikipedia/pt/f/f7/SCBage.png", // Bagé (Brasil)
  "bahia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Esporte_Clube_Bahia_logo.svg/500px-Esporte_Clube_Bahia_logo.svg.png", // Bahia (Brasil)
  "bala town": "https://upload.wikimedia.org/wikipedia/pt/7/76/Bala_Town_FC.png", // Bala Town (País de Gales)
  "ballymena united": "https://upload.wikimedia.org/wikipedia/pt/0/06/Ballymena_United_crest_2015.png", // Ballymena United (Irlanda do Norte)
  "banfield": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Banfield_2022.png/500px-Banfield_2022.png", // Banfield (Argentina)
  "bangor": "https://upload.wikimedia.org/wikipedia/pt/4/48/Bangor_City_FC_Logo.png", // Bangor (Irlanda do Norte)
  "bangu": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Bangu_Atletico_Clube.svg/500px-Bangu_Atletico_Clube.svg.png", // Bangu (Brasil)
  "barau": "https://upload.wikimedia.org/wikipedia/commons/b/b9/Baraufclogo.jpg", // Barau (Nigéria)
  "barbalha": "https://upload.wikimedia.org/wikipedia/pt/3/33/BarbalhaFC2021.png", // Barbalha (Brasil)
  "barcelona": "https://thumb.wikimedia.org/wikipedia/en/thumb/4/47/FC_Barcelona_%28crest%29.svg/500px-FC_Barcelona_%28crest%29.svg.png", // Barcelona (Espanha)
  "barcelona sc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Barcelona_Sporting_Club_%28Guayaquil%2C_Ecuador%29_logo.svg/500px-Barcelona_Sporting_Club_%28Guayaquil%2C_Ecuador%29_logo.svg.png", // Barcelona SC (Equador)
  "bari": "https://upload.wikimedia.org/wikipedia/pt/6/63/SSC_Bari_Logo_2018.png", // Bari (Itália)
  "barra-sc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Barra_FC_novo_escudo_2026.png/500px-Barra_FC_novo_escudo_2026.png", // Barra-SC (Brasil)
  "barracas central": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Barracas_central_logo.svg/500px-Barracas_central_logo.svg.png", // Barracas Central (Argentina)
  "barreiras": "https://upload.wikimedia.org/wikipedia/commons/f/f3/Escudo_do_Barreiras_FC.png", // Barreiras (Brasil)
  "barry town united": "https://upload.wikimedia.org/wikipedia/pt/6/69/Barry_Town_United_FC.png", // Barry Town United (País de Gales)
  "basel": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/FC_Basel_crest.svg/500px-FC_Basel_crest.svg.png", // Basel (Suíça)
  "bashundhara kings": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Logo_de_Bashundhara_Kings.svg/500px-Logo_de_Bashundhara_Kings.svg.png", // Bashundhara Kings (Bangladesh)
  "bastia": "https://upload.wikimedia.org/wikipedia/pt/2/2d/SC_Bastia.png", // Bastia (França)
  "batel": "https://upload.wikimedia.org/wikipedia/pt/9/98/Escudo_Batel_Guarapuava.png", // Batel (Brasil)
  "bayern de munique": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/FC_Bayern_M%C3%BCnchen_logo_%282024%29.svg/500px-FC_Bayern_M%C3%BCnchen_logo_%282024%29.svg.png", // Bayern de Munique (Alemanha)
  "bayern münchen": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/FC_Bayern_M%C3%BCnchen_logo_%282024%29.svg/500px-FC_Bayern_M%C3%BCnchen_logo_%282024%29.svg.png", // Bayern München (Alemanha)
  "bays fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/FerrymeadBaysCrest.png/500px-FerrymeadBaysCrest.png", // BAYS FC (Santa Lúcia)
  "beerschot": "https://upload.wikimedia.org/wikipedia/pt/a/ae/KFC_Germinal_Beerschot.png", // Beerschot (Bélgica)
  "beitar jerusalem": "https://upload.wikimedia.org/wikipedia/pt/4/4f/Beitarjerusalemnewlogo.png", // Beitar Jerusalem (Israel)
  "belenense": "https://upload.wikimedia.org/wikipedia/commons/2/2a/Os_Belenenses.png", // Belenense (Brasil)
  "belgrano": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Escudo_de_Belgrano_Athletic_Club.svg/500px-Escudo_de_Belgrano_Athletic_Club.svg.png", // Belgrano (Argentina)
  "benfica": "https://thumb.wikimedia.org/wikipedia/pt/thumb/3/3c/SL_Benfica_2026_Emblem.svg/500px-SL_Benfica_2026_Emblem.svg.png", // Benfica (Portugal)
  "beroe stara zagora": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/BeroeLogo.png/500px-BeroeLogo.png", // Beroe Stara Zagora (Bulgária)
  "betim": "https://upload.wikimedia.org/wikipedia/pt/4/48/Logo_Betim_Futebol.png", // Betim (Brasil)
  "beşiktaş": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/BesiktasJK-Logo.svg/500px-BesiktasJK-Logo.svg.png", // Beşiktaş (Turquia)
  "birmingham city": "https://upload.wikimedia.org/wikipedia/pt/6/6c/Birmingham_City_FC.png", // Birmingham City (Inglaterra)
  "birmingham legion fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/Logo_of_Birmingham_Legion_FC.svg/500px-Logo_of_Birmingham_Legion_FC.svg.png", // Birmingham Legion FC (Estados Unidos)
  "blackburn rovers": "https://thumb.wikimedia.org/wikipedia/pt/thumb/0/0f/Blackburn_Rovers.svg/500px-Blackburn_Rovers.svg.png", // Blackburn Rovers (Inglaterra)
  "blau-weiß linz": "https://upload.wikimedia.org/wikipedia/pt/e/e9/FC_Blau-Wei%C3%9F_Linz_logo.png", // Blau-Weiß Linz (Áustria)
  "blooming": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Club_blooming.png/500px-Club_blooming.png", // Blooming (Bolívia)
  "blumenau": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/EscudoBlumenauEC.svg/500px-EscudoBlumenauEC.svg.png", // Blumenau (Brasil)
  "boa esporte": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Boa_EC_-_MG.svg/500px-Boa_EC_-_MG.svg.png", // Boa Esporte (Brasil)
  "boavista": "https://upload.wikimedia.org/wikipedia/pt/5/5c/Logo_Boavista_FC.png", // Boavista (Brasil)
  "boca juniors": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Boca_Juniors_logo_2026.svg/500px-Boca_Juniors_logo_2026.svg.png", // Boca Juniors (Argentina)
  "bodø/glimt": "https://thumb.wikimedia.org/wikipedia/en/thumb/8/8d/FK_Bodo_Glimt_logo.svg/500px-FK_Bodo_Glimt_logo.svg.png", // Bodø/Glimt (Noruega)
  "bokelj kotor": "https://upload.wikimedia.org/wikipedia/pt/2/2b/FK_Bokelj_Kotor_Logo.png", // Bokelj Kotor (Montenegro)
  "bologna": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Bologna_F.C._1909_logo.svg/500px-Bologna_F.C._1909_logo.svg.png", // Bologna (Itália)
  "bolívar": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Emblem_bolivar.png/500px-Emblem_bolivar.png", // Bolívar (Bolívia)
  "bom jesus": "https://upload.wikimedia.org/wikipedia/pt/5/5b/BomJesusEC_%282023%29.png", // Bom Jesus (Brasil)
  "bonsucesso": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Bonsucesso_FC_-_Oficial.png/500px-Bonsucesso_FC_-_Oficial.png", // Bonsucesso (Brasil)
  "borac banja luka": "https://upload.wikimedia.org/wikipedia/pt/1/11/FK_Borac_Banja_Luka_Logo.png", // Borac Banja Luka (Bósnia)
  "borussia dortmund": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Borussia_Dortmund_logo.svg/500px-Borussia_Dortmund_logo.svg.png", // Borussia Dortmund (Alemanha)
  "borussia mönchengladbach": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Borussia_M%C3%B6nchengladbach_logo.svg/500px-Borussia_M%C3%B6nchengladbach_logo.svg.png", // Borussia Mönchengladbach (Alemanha)
  "boston river": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Bostonriversad-alta.png/500px-Bostonriversad-alta.png", // Boston River (Uruguai)
  "botafogo-pb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/BotafogoPB_logo.png/500px-BotafogoPB_logo.png", // Botafogo-PB (Brasil)
  "botafogo-sp": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/Botafogo_Futebol_Clube.svg/500px-Botafogo_Futebol_Clube.svg.png", // Botafogo-SP (Brasil)
  "botev plovdiv": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/PFC_Botev_Plovdiv_logo.svg/500px-PFC_Botev_Plovdiv_logo.svg.png", // Botev Plovdiv (Bulgária)
  "botev vratsa": "https://upload.wikimedia.org/wikipedia/commons/f/f5/BC_Botev_Vratsa_logo.png", // Botev Vratsa (Bulgária)
  "boulogne": "https://upload.wikimedia.org/wikipedia/pt/d/d5/US_Boulogne_logo.png", // Boulogne (França)
  "braga": "https://upload.wikimedia.org/wikipedia/pt/2/27/SC_Braga_Emblema_2026.png", // Braga (Portugal)
  "bragantino": "https://upload.wikimedia.org/wikipedia/pt/9/96/BragantinoCP2018.png", // Bragantino (Brasil)
  "brasil de farroupilha": "https://upload.wikimedia.org/wikipedia/pt/4/49/Sociedade_Esportiva_Recreativa_e_Cultural_Brasil_escudo.png", // Brasil de Farroupilha (Brasil)
  "brasil de pelotas": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Gr%C3%AAmio_Esportivo_Brasil_%28Pelotas%2C_Rio_Grande_do_Sul%29_logo_%281_silver_star%29.svg/500px-Gr%C3%AAmio_Esportivo_Brasil_%28Pelotas%2C_Rio_Grande_do_Sul%29_logo_%281_silver_star%29.svg.png", // Brasil de Pelotas (Brasil)
  "bravo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Johnny_Bravo_series_logo.png/500px-Johnny_Bravo_series_logo.png", // Bravo (Eslovênia)
  "breiðablik": "https://upload.wikimedia.org/wikipedia/pt/c/ce/Brei%C3%B0ablik_UBK_Logo.png", // Breiðablik (Islândia)
  "brentford": "https://upload.wikimedia.org/wikipedia/pt/5/5a/Brentford_FC.png", // Brentford (Inglaterra)
  "brighton & hove albion": "https://upload.wikimedia.org/wikipedia/pt/3/3f/Brighton_%26_Hove_Albion.png", // Brighton & Hove Albion (Inglaterra)
  "bristol city": "https://upload.wikimedia.org/wikipedia/pt/c/c0/Bristol_City_FC.png", // Bristol City (Inglaterra)
  "brooklyn fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Brooklyn_FC_logo.svg/500px-Brooklyn_FC_logo.svg.png", // Brooklyn FC (Estados Unidos)
  "brusque": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Brusque_Futebol_Clube_logo.svg/500px-Brusque_Futebol_Clube_logo.svg.png", // Brusque (Brasil)
  "budućnost podgorica": "https://upload.wikimedia.org/wikipedia/pt/6/6f/Fk_Buducnost_Logo.png", // Budućnost Podgorica (Montenegro)
  "burgos": "https://upload.wikimedia.org/wikipedia/pt/0/00/Burgos_CF_escudo.png", // Burgos (Espanha)
  "burnley": "https://upload.wikimedia.org/wikipedia/pt/3/37/Burnley_F.C._logo.png", // Burnley (Inglaterra)
  "cabofriense": "https://upload.wikimedia.org/wikipedia/commons/2/29/AA_Cabofriense_escudo.png", // Cabofriense (Brasil)
  "cagliari": "https://thumb.wikimedia.org/wikipedia/en/thumb/a/ae/Cagliari_Elmas_Airport_logo.svg/500px-Cagliari_Elmas_Airport_logo.svg.png", // Cagliari (Itália)
  "cajamarca": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Escudo_de_Cajamarca.svg/500px-Escudo_de_Cajamarca.svg.png", // Cajamarca (Peru)
  "caldense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/LOGO-OFICIAL-DA-CALDENSE-contorno-verde.png/500px-LOGO-OFICIAL-DA-CALDENSE-contorno-verde.png", // Caldense (Brasil)
  "calouros do ar": "https://upload.wikimedia.org/wikipedia/pt/f/ff/Calouros_do_Ar.png", // Calouros do Ar (Brasil)
  "camaçari": "https://upload.wikimedia.org/wikipedia/pt/b/b9/Escudo_do_Sport_Cama%C3%A7ariense.png", // Camaçari (Brasil)
  "camboriú": "https://upload.wikimedia.org/wikipedia/pt/1/17/Escudo_do_Cambori%C3%BA_FC_%282022%29.png", // Camboriú (Brasil)
  "cambuur": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/Wapen_SC_Cambuur.png/500px-Wapen_SC_Cambuur.png", // Cambuur (Holanda)
  "cametá": "https://upload.wikimedia.org/wikipedia/pt/3/3b/CametaSC.png", // Cametá (Brasil)
  "campinense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Campinense_Clube_logo_%287_stars%2C_with_name%29.png/500px-Campinense_Clube_logo_%287_stars%2C_with_name%29.png", // Campinense (Brasil)
  "campo grande": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Campo_Grande_AC_-_RJ.svg/500px-Campo_Grande_AC_-_RJ.svg.png", // Campo Grande (Brasil)
  "canaã": "https://upload.wikimedia.org/wikipedia/pt/e/e9/EscudoCanaaPA.png", // Canaã (Brasil)
  "capital-df": "https://upload.wikimedia.org/wikipedia/pt/a/a8/Capital_CF_escudo_%282024%29.png", // Capital-DF (Brasil)
  "capivariano": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Capivariano_FC.png/500px-Capivariano_FC.png", // Capivariano (Brasil)
  "caracas": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Metro_de_Caracas_%28Venezuela%29_logo.svg/500px-Metro_de_Caracas_%28Venezuela%29_logo.svg.png", // Caracas (Venezuela)
  "carajás": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/CarajasECpa.png/500px-CarajasECpa.png", // Carajás (Brasil)
  "carapebus": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/AA_Carapebus_%28RJ%29_-_Logo.png/500px-AA_Carapebus_%28RJ%29_-_Logo.png", // Carapebus (Brasil)
  "caravaggio": "https://upload.wikimedia.org/wikipedia/pt/5/54/Escudo_Caravaggio_2024.png", // Caravaggio (Brasil)
  "cardiff metropolitan university": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Shield_of_Cardiff_Metropolitan_University.svg/500px-Shield_of_Cardiff_Metropolitan_University.svg.png", // Cardiff Metropolitan University (País de Gales)
  "cariri": "https://upload.wikimedia.org/wikipedia/commons/a/a7/Cariri_Football_Club_logo.png", // Cariri (Brasil)
  "carlos renaux": "https://upload.wikimedia.org/wikipedia/pt/f/f1/CACarlos_Renaux.png", // Carlos Renaux (Brasil)
  "casa pia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Casa-pia-ac-2017-logo.png/500px-Casa-pia-ac-2017-logo.png", // Casa Pia (Portugal)
  "castanhal": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Castanhal_Esporte_Clube.svg/500px-Castanhal_Esporte_Clube.svg.png", // Castanhal (Brasil)
  "castellón": "https://upload.wikimedia.org/wikipedia/pt/b/b4/CD_Castell%C3%B3n.png", // Castellón (Espanha)
  "catanduva": "https://upload.wikimedia.org/wikipedia/pt/2/22/CatanduvaFC.png", // Catanduva (Brasil)
  "caucaia": "https://upload.wikimedia.org/wikipedia/pt/f/fb/CaucaiaEC2019.png", // Caucaia (Brasil)
  "caçador": "https://upload.wikimedia.org/wikipedia/pt/1/1a/CACCa%C3%A7adorense.png", // Caçador (Brasil)
  "cd huíla": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/Escudo_de_Atl%C3%A9tico_Huila.svg/500px-Escudo_de_Atl%C3%A9tico_Huila.svg.png", // CD Huíla (Angola)
  "ceará": "https://upload.wikimedia.org/wikipedia/commons/2/20/Escudo_do_Ferrovi%C3%A1rio_Atl%C3%A9tico_Clube.png", // Ceará (Brasil)
  "ceilândia": "https://upload.wikimedia.org/wikipedia/commons/0/06/Escudo_ceilandia-removebg-preview.png", // Ceilândia (Brasil)
  "celta vigo": "https://upload.wikimedia.org/wikipedia/pt/3/3d/Celta_de_Vigo.png", // Celta Vigo (Espanha)
  "celtic": "https://upload.wikimedia.org/wikipedia/pt/3/39/Celtic_FC_logo.png", // Celtic (Escócia)
  "central": "https://upload.wikimedia.org/wikipedia/pt/2/2a/CentralSC.png", // Central (Brasil)
  "central coast mariners": "https://thumb.wikimedia.org/wikipedia/en/thumb/e/e9/Central_Coast_Mariners_Football_Club_logo.svg/500px-Central_Coast_Mariners_Football_Club_logo.svg.png", // Central Coast Mariners (Austrália)
  "central córdoba": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/Central_Cordoba_SdE_crest_%282025%29.svg/500px-Central_Cordoba_SdE_crest_%282025%29.svg.png", // Central Córdoba (Argentina)
  "central español": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Escudo_Central_Espa%C3%B1ol_FC.png/500px-Escudo_Central_Espa%C3%B1ol_FC.png", // Central Español (Uruguai)
  "centro oeste": "https://upload.wikimedia.org/wikipedia/pt/c/c2/Centro_Oeste_FC.png", // Centro Oeste (Brasil)
  "cercle brugge": "https://upload.wikimedia.org/wikipedia/commons/b/bd/Logo_Cercle_Brugge_2022.png", // Cercle Brugge (Bélgica)
  "cerro": "https://upload.wikimedia.org/wikipedia/commons/7/7e/CACerro_logo.png", // Cerro (Uruguai)
  "cerro porteño": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Escudo_Club_Cerro_Porte%C3%B1o_2023-Actual.svg/500px-Escudo_Club_Cerro_Porte%C3%B1o_2023-Actual.svg.png", // Cerro Porteño (Paraguai)
  "cesena": "https://upload.wikimedia.org/wikipedia/pt/0/0b/AC_Cesena_logo.png", // Cesena (Itália)
  "cf montréal": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Logo_of_CF_Montreal_2023.svg/500px-Logo_of_CF_Montreal_2023.svg.png", // CF Montréal (Estados Unidos/Canadá)
  "cfr cluj": "https://upload.wikimedia.org/wikipedia/commons/c/c1/Camora_-_CFR_Cluj_-_Lazio_0-0_%2852708030789%29_%28cropped%29.png", // CFR Cluj (Romênia)
  "chapecoense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Logo_Associa%C3%A7%C3%A3o_Chapecoense_de_Futebol.svg/500px-Logo_Associa%C3%A7%C3%A3o_Chapecoense_de_Futebol.svg.png", // Chapecoense (Brasil)
  "charlton athletic": "https://upload.wikimedia.org/wikipedia/pt/9/9a/Charlton_Athletic_FC.png", // Charlton Athletic (Inglaterra)
  "chelsea": "https://thumb.wikimedia.org/wikipedia/pt/thumb/c/cc/Chelsea_FC.svg/500px-Chelsea_FC.svg.png", // Chelsea (Inglaterra)
  "cherno more varna": "https://upload.wikimedia.org/wikipedia/pt/6/66/Cherno_More_Varna_logo.png", // Cherno More Varna (Bulgária)
  "chicago fire fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Chicago_Fire_logo%2C_2021.svg/500px-Chicago_Fire_logo%2C_2021.svg.png", // Chicago Fire FC (Estados Unidos/Canadá)
  "cianorte": "https://upload.wikimedia.org/wikipedia/pt/1/11/Cianorte.png", // Cianorte (Brasil)
  "cienciano": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/Escudo_Cienciano.png/500px-Escudo_Cienciano.png", // Cienciano (Peru)
  "city london": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/City%2C_University_of_London_Logo%2C_Sep_2016.jpg/500px-City%2C_University_of_London_Logo%2C_Sep_2016.jpg", // City London (Brasil)
  "clermont": "https://upload.wikimedia.org/wikipedia/pt/2/21/Clermont_Foot_63_logo.png", // Clermont (França)
  "cliftonville": "https://upload.wikimedia.org/wikipedia/pt/a/ae/Cliftonville.png", // Cliftonville (Irlanda do Norte)
  "club brugge": "https://upload.wikimedia.org/wikipedia/pt/c/cc/Club_Brugge_KV_Logo.png", // Club Brugge (Bélgica)
  "cobresal": "https://upload.wikimedia.org/wikipedia/pt/c/ce/Cobresal.png", // Cobresal (Chile)
  "coimbra": "https://upload.wikimedia.org/wikipedia/pt/e/ea/Associa%C3%A7%C3%A3o_Acad%C3%A9mica_de_Coimbra.png", // Coimbra (Brasil)
  "coleraine": "https://upload.wikimedia.org/wikipedia/pt/1/13/Coleraine_FC.png", // Coleraine (Irlanda do Norte)
  "colo-colo": "https://upload.wikimedia.org/wikipedia/pt/e/e8/Colo-Colo_Futbol_Club.png", // Colo-Colo (Chile)
  "colorado springs switchbacks fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Colorado_Springs_Switchbacks_FC_logo.svg/500px-Colorado_Springs_Switchbacks_FC_logo.svg.png", // Colorado Springs Switchbacks FC (Estados Unidos)
  "columbus crew": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/Columbus_Crew_logo_2021.svg/500px-Columbus_Crew_logo_2021.svg.png", // Columbus Crew (Estados Unidos/Canadá)
  "colwyn bay": "https://upload.wikimedia.org/wikipedia/pt/e/ee/Colwyn_Bay_FC.png", // Colwyn Bay (País de Gales)
  "como": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Calcio_Como_-_logo_%28Italy%2C_2019-%29.svg/500px-Calcio_Como_-_logo_%28Italy%2C_2019-%29.svg.png", // Como (Itália)
  "comunicaciones": "https://thumb.wikimedia.org/wikipedia/en/thumb/7/7c/MVS_Comunicaciones_2009_logo.png/500px-MVS_Comunicaciones_2009_logo.png", // Comunicaciones (Guatemala)
  "concórdia": "https://upload.wikimedia.org/wikipedia/pt/1/16/Conc%C3%B3rdia_Atl%C3%A9tico_Clube.png", // Concórdia (Brasil)
  "confiança": "https://upload.wikimedia.org/wikipedia/pt/1/1a/Confian%C3%A7aSap%C3%A9.png", // Confiança (Brasil)
  "corinthians": "https://upload.wikimedia.org/wikipedia/pt/b/b4/Corinthians_simbolo.png", // Corinthians (Brasil)
  "coritiba": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Coritiba_Foot_Ball_Club_logo.svg/500px-Coritiba_Foot_Ball_Club_logo.svg.png", // Coritiba (Brasil)
  "correcaminos uat": "https://upload.wikimedia.org/wikipedia/commons/8/8e/Escudo_del_CF_Correcaminos_de_la_UAT.png", // Correcaminos UAT (México)
  "cosmos": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/New_York_Cosmos_2025_logo.svg/500px-New_York_Cosmos_2025_logo.svg.png", // Cosmos (San Marino)
  "coventry city": "https://upload.wikimedia.org/wikipedia/pt/3/39/Coventry_City_FC.png", // Coventry City (Inglaterra)
  "crac": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Escudo_do_Clube_Recreativo_e_Atl%C3%A9tico_Catalano_%28CRAC%29.svg/500px-Escudo_do_Clube_Recreativo_e_Atl%C3%A9tico_Catalano_%28CRAC%29.svg.png", // CRAC (Brasil)
  "cracovia": "https://thumb.wikimedia.org/wikipedia/pt/thumb/3/35/Cracovia_%28football_club%29_logo.png/500px-Cracovia_%28football_club%29_logo.png", // Cracovia (Polônia)
  "crateús": "https://upload.wikimedia.org/wikipedia/pt/f/f2/Crate%C3%BAs_EC.png", // Crateús (Brasil)
  "crato": "https://upload.wikimedia.org/wikipedia/pt/a/a0/CratoEC.png", // Crato (Brasil)
  "crb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Clube_de_Regatas_Brasil_logo.svg/500px-Clube_de_Regatas_Brasil_logo.svg.png", // CRB (Brasil)
  "criciúma": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Crici%C3%BAma_EC_2025_crest.svg/500px-Crici%C3%BAma_EC_2025_crest.svg.png", // Criciúma (Brasil)
  "crusaders": "https://upload.wikimedia.org/wikipedia/pt/9/90/Crusaders_FC.png", // Crusaders (Irlanda do Norte)
  "cruz azul": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Club_de_F%C3%BAtbol_Cruz_Azul_logo.svg/500px-Club_de_F%C3%BAtbol_Cruz_Azul_logo.svg.png", // Cruz Azul (México)
  "cruzeiro": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Cruzeiro_Esporte_Clube_%28logo%29.svg/500px-Cruzeiro_Esporte_Clube_%28logo%29.svg.png", // Cruzeiro (Brasil)
  "crystal palace": "https://upload.wikimedia.org/wikipedia/pt/c/c1/Crystal_Palace_FC_logo.png", // Crystal Palace (Inglaterra)
  "cska moscow": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/CSKA_Moscow_logo.svg/500px-CSKA_Moscow_logo.svg.png", // CSKA Moscow (Rússia)
  "cska sofia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/CSKA_Sofia_logo.svg/500px-CSKA_Sofia_logo.svg.png", // CSKA Sofia (Bulgária)
  "cuiabá": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/Cuiab%C3%A1_Esporte_Clube.svg/500px-Cuiab%C3%A1_Esporte_Clube.svg.png", // Cuiabá (Brasil)
  "cádiz": "https://upload.wikimedia.org/wikipedia/pt/e/eb/C%C3%A1diz_Club_de_F%C3%BAtbol_logo.png", // Cádiz (Espanha)
  "córdoba": "https://upload.wikimedia.org/wikipedia/pt/5/5b/C%C3%B3rdobaCF_logo2014.png", // Córdoba (Espanha)
  "dac dunajská streda": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/FC_DAC_1904_Dunajsk%C3%A1_Streda_svg_logo.svg/500px-FC_DAC_1904_Dunajsk%C3%A1_Streda_svg_logo.svg.png", // DAC Dunajská Streda (Eslováquia)
  "danubio": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Escudo_oficial_de_Danubio_FC.png/500px-Escudo_oficial_de_Danubio_FC.png", // Danubio (Uruguai)
  "darmstadt 98": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e5/SV_Darmstadt_98_Logo.svg/500px-SV_Darmstadt_98_Logo.svg.png", // Darmstadt 98 (Alemanha)
  "de graafschap": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Logo_Betaald_Voetbal_De_Graafschap.svg/500px-Logo_Betaald_Voetbal_De_Graafschap.svg.png", // De Graafschap (Holanda)
  "debrecen": "https://upload.wikimedia.org/wikipedia/pt/8/83/Debreceni_VSC_logo.png", // Debrecen (Hungria)
  "defensa y justicia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Escudo_del_Club_Social_y_Deportivo_Defensa_y_Justicia.svg/500px-Escudo_del_Club_Social_y_Deportivo_Defensa_y_Justicia.svg.png", // Defensa y Justicia (Argentina)
  "defensor sporting": "https://upload.wikimedia.org/wikipedia/pt/5/5d/Defensor_Sporting.png", // Defensor Sporting (Uruguai)
  "democrata-gv": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Esporte_Clube_Democrata_logo.svg/500px-Esporte_Clube_Democrata_logo.svg.png", // Democrata-GV (Brasil)
  "democrata-sl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Democrata_de_Sete_Lagoas.svg/500px-Democrata_de_Sete_Lagoas.svg.png", // Democrata-SL (Brasil)
  "deportes concepción": "https://upload.wikimedia.org/wikipedia/pt/4/49/DeportesConcepcion.png", // Deportes Concepción (Chile)
  "deportes la serena": "https://upload.wikimedia.org/wikipedia/pt/7/78/DeportesLaSerena_.png", // Deportes La Serena (Chile)
  "deportes limache": "https://upload.wikimedia.org/wikipedia/pt/2/2d/DeportesLimache.png", // Deportes Limache (Chile)
  "deportes tolima": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Escudo_del_Deportes_Tolima.svg/500px-Escudo_del_Deportes_Tolima.svg.png", // Deportes Tolima (Colômbia)
  "deportivo garcilaso": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/Deportivo_Garcilaso.svg/500px-Deportivo_Garcilaso.svg.png", // Deportivo Garcilaso (Peru)
  "deportivo la coruña": "https://upload.wikimedia.org/wikipedia/pt/4/47/Deportivo_de_La_Coru%C3%B1a.png", // Deportivo La Coruña (Espanha)
  "deportivo maldonado": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Escudo_Deportivo_Maldonado.png/500px-Escudo_Deportivo_Maldonado.png", // Deportivo Maldonado (Uruguai)
  "deportivo pasto": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/Escudo_Deportivo_Pasto_2026.png/500px-Escudo_Deportivo_Pasto_2026.png", // Deportivo Pasto (Colômbia)
  "deportivo pereira": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Deportivo_Pereira_logo.svg/500px-Deportivo_Pereira_logo.svg.png", // Deportivo Pereira (Colômbia)
  "deportivo riestra": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Escudo_del_Club_Deportivo_Riestra.svg/500px-Escudo_del_Club_Deportivo_Riestra.svg.png", // Deportivo Riestra (Argentina)
  "derby county": "https://upload.wikimedia.org/wikipedia/pt/d/db/Derby_County_FC.png", // Derby County (Inglaterra)
  "differdange 03": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/FC_Differdange_03_Logo.svg/500px-FC_Differdange_03_Logo.svg.png", // Differdange 03 (Luxemburgo)
  "dila gori": "https://upload.wikimedia.org/wikipedia/pt/d/d8/FC_Dila_Gori_%28Logo%29.jpg", // Dila Gori (Geórgia)
  "dinamo batumi": "https://upload.wikimedia.org/wikipedia/pt/d/d0/FC_Dinamo_Batumi_logo.jpg", // Dinamo Batumi (Geórgia)
  "dinamo bucurești": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/FC_Dinamo_Bucure%C8%99ti_-_logo_2026.svg/500px-FC_Dinamo_Bucure%C8%99ti_-_logo_2026.svg.png", // Dinamo București (Romênia)
  "dinamo city": "https://upload.wikimedia.org/wikipedia/pt/e/eb/Dinamo_Tirana_Logo.png", // Dinamo City (Albânia)
  "dinamo zagreb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Logo_GNK_Dinamo_Zagreb_%282019%29.svg/500px-Logo_GNK_Dinamo_Zagreb_%282019%29.svg.png", // Dinamo Zagreb (Croácia)
  "diósgyőr": "https://upload.wikimedia.org/wikipedia/pt/6/6b/Diosgyori_VTK_logo.png", // Diósgyőr (Hungria)
  "djurgården": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Djurgardens_IF_logo.svg/500px-Djurgardens_IF_logo.svg.png", // Djurgården (Suécia)
  "domagnano": "https://upload.wikimedia.org/wikipedia/pt/2/2d/FC_Domagnano_logo.png", // Domagnano (San Marino)
  "drita": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/FC_Drita_Official_Logo.svg/500px-FC_Drita_Official_Logo.svg.png", // Drita (Kosovo)
  "dukla prague": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/FK_Dukla_Praha_logo.png/500px-FK_Dukla_Praha_logo.png", // Dukla Prague (República Tcheca)
  "dundee united": "https://upload.wikimedia.org/wikipedia/pt/b/b6/Dundee_United_FC_logo.png", // Dundee United (Escócia)
  "dunkerque": "https://upload.wikimedia.org/wikipedia/pt/1/12/USL_Dunkerque_Logo.png", // Dunkerque (França)
  "duque de caxias": "https://upload.wikimedia.org/wikipedia/pt/e/e3/Duque_de_Caxias_Futebol_Clube.png", // Duque de Caxias (Brasil)
  "dynamo dresden": "https://upload.wikimedia.org/wikipedia/pt/8/8a/Logo_SG_Dynamo_Dresden_neu.png", // Dynamo Dresden (Alemanha)
  "dynamo kyiv": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Futbolny_Klub_Dynamo_Kyiv_logo.svg/500px-Futbolny_Klub_Dynamo_Kyiv_logo.svg.png", // Dynamo Kyiv (Ucrânia)
  "dynamo moscow": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/HC_Dynamo_Moscow_Logo_2019.svg/500px-HC_Dynamo_Moscow_Logo_2019.svg.png", // Dynamo Moscow (Rússia)
  "eb/streymur": "https://upload.wikimedia.org/wikipedia/pt/f/fd/EBStreymur_logo.png", // EB/Streymur (Ilhas Faroe)
  "ec são bernardo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Esporte_Clube_S%C3%A3o_Bernardo.svg/500px-Esporte_Clube_S%C3%A3o_Bernardo.svg.png", // EC São Bernardo (Brasil)
  "eibar": "https://thumb.wikimedia.org/wikipedia/en/thumb/3/3b/SD_Eibar_logo_2016.svg/500px-SD_Eibar_logo_2016.svg.png", // Eibar (Espanha)
  "eintracht braunschweig": "https://upload.wikimedia.org/wikipedia/pt/c/c1/Logo_Eintracht_Braunschweig.png", // Eintracht Braunschweig (Alemanha)
  "eintracht frankfurt": "https://upload.wikimedia.org/wikipedia/commons/2/29/Logo_Eintracht_Frankfurt_1970_-_1977.gif", // Eintracht Frankfurt (Alemanha)
  "elbasani": "https://upload.wikimedia.org/wikipedia/pt/d/de/KF_Elbasani_logo.png", // Elbasani (Albânia)
  "elche": "https://upload.wikimedia.org/wikipedia/pt/8/82/Elche.png", // Elche (Espanha)
  "emelec": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/EscudoCSEmelec.png/500px-EscudoCSEmelec.png", // Emelec (Equador)
  "emmen": "https://upload.wikimedia.org/wikipedia/pt/0/01/FC_Emmen_logo.png", // Emmen (Holanda)
  "empoli": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/Empoli_FC_logo.svg/500px-Empoli_FC_logo.svg.png", // Empoli (Itália)
  "epitsentr kamianets-podilskyi": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Epicentr_fc_logo.png/500px-Epicentr_fc_logo.png", // Epitsentr Kamianets-Podilskyi (Ucrânia)
  "esmac": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/LogoESMAC.png/500px-LogoESMAC.png", // ESMAC (Brasil)
  "espanyol": "https://upload.wikimedia.org/wikipedia/pt/2/29/Rcd_espanyol_logo.png", // Espanyol (Espanha)
  "esporte limoeiro": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Esporte_Limoeiro_escudo_2026.png/500px-Esporte_Limoeiro_escudo_2026.png", // Esporte Limoeiro (Brasil)
  "esportivo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/Clube_Esportivo_Bento_Gon%C3%A7alves_logo.svg/500px-Clube_Esportivo_Bento_Gon%C3%A7alves_logo.svg.png", // Esportivo (Brasil)
  "estoril": "https://upload.wikimedia.org/wikipedia/pt/9/9d/Logo_Estoril-Praia.png", // Estoril (Portugal)
  "estrela amadora": "https://upload.wikimedia.org/wikipedia/commons/a/a4/Emblema_Estrela_da_Amadora.jpg", // Estrela Amadora (Portugal)
  "estrella": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Estrella_Galicia_escudo_color_vectorial_HDJR.svg/500px-Estrella_Galicia_escudo_color_vectorial_HDJR.svg.png", // Estrella (Aruba)
  "estudiantes de mérida": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Logo_de_Estudiantes_de_M%C3%A9rida.png/500px-Logo_de_Estudiantes_de_M%C3%A9rida.png", // Estudiantes de Mérida (Venezuela)
  "estudiantes la plata": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Estudiantes_de_la_Plata_crest_%282025%29.svg/500px-Estudiantes_de_la_Plata_crest_%282025%29.svg.png", // Estudiantes La Plata (Argentina)
  "estudiantes río cuarto": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Escudo_Asociacion_Atl%C3%A9tica_Estudiantes_de_R%C3%ADo_Cuarto.svg/500px-Escudo_Asociacion_Atl%C3%A9tica_Estudiantes_de_R%C3%ADo_Cuarto.svg.png", // Estudiantes Río Cuarto (Argentina)
  "europa": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/UEFA_Europa_League_logo_%282024_version%29.svg/500px-UEFA_Europa_League_logo_%282024_version%29.svg.png", // Europa (Gibraltar)
  "everton": "https://upload.wikimedia.org/wikipedia/pt/a/ae/Everton_FC_logo_2014.png", // Everton (Inglaterra)
  "excelsior": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Excelsior_Rotterdam_logo_2021.svg/500px-Excelsior_Rotterdam_logo_2021.svg.png", // Excelsior (Holanda)
  "eyüpspor": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Ey%C3%BCpspor_Logosu.png/500px-Ey%C3%BCpspor_Logosu.png", // Eyüpspor (Turquia)
  "fa šiauliai": "https://upload.wikimedia.org/wikipedia/pt/c/ca/FA_%C5%A0iauliai_logo.png", // FA Šiauliai (Lituânia)
  "falkirk": "https://upload.wikimedia.org/wikipedia/pt/5/54/Falkirk_FC_logo.png", // Falkirk (Escócia)
  "famalicão": "https://upload.wikimedia.org/wikipedia/pt/6/61/Escudo_Famalic%C3%A3o.png", // Famalicão (Portugal)
  "farense": "https://upload.wikimedia.org/wikipedia/pt/d/d1/S.C._Farense.png", // Farense (Portugal)
  "farul constanța": "https://upload.wikimedia.org/wikipedia/pt/4/41/FC_Farul_Constanta.png", // Farul Constanța (Romênia)
  "fc acopiara": "https://upload.wikimedia.org/wikipedia/pt/a/ae/FCAcopiara.png", // FC Acopiara (Brasil)
  "fc cascavel": "https://upload.wikimedia.org/wikipedia/pt/2/29/FC_Cascavel.png", // FC Cascavel (Brasil)
  "fc eindhoven": "https://upload.wikimedia.org/wikipedia/pt/8/88/Football_Club_Eindhoven_logo.png", // FC Eindhoven (Holanda)
  "fc santa coloma": "https://upload.wikimedia.org/wikipedia/pt/a/ab/Santa-Coloma1.png", // FC Santa Coloma (Andorra)
  "fc tokyo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/FC_Tokyo_%28logo%29.svg/500px-FC_Tokyo_%28logo%29.svg.png", // FC Tokyo (Japão)
  "fci levadia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/FC_Levadia_Tallinnin.png/500px-FC_Levadia_Tallinnin.png", // FCI Levadia (Estônia)
  "fcsb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Fcsb-logo.svg/500px-Fcsb-logo.svg.png", // FCSB (Romênia)
  "feirense": "https://upload.wikimedia.org/wikipedia/pt/2/2a/EscudoFeirense.png", // Feirense (Portugal)
  "felgueiras": "https://upload.wikimedia.org/wikipedia/pt/c/c0/FC_Felgueiras.png", // Felgueiras (Portugal)
  "fenerbahçe": "https://upload.wikimedia.org/wikipedia/pt/0/0a/Fenerbah%C3%A7e_SK_logo.png", // Fenerbahçe (Turquia)
  "ferroviária": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Associa%C3%A7%C3%A3o_Ferrovi%C3%A1ria_de_Esportes_logo.svg/500px-Associa%C3%A7%C3%A3o_Ferrovi%C3%A1ria_de_Esportes_logo.svg.png", // Ferroviária (Brasil)
  "ferroviário": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Oper%C3%A1rio_Ferrovi%C3%A1rio_Esporte_Clube_logo.svg/500px-Oper%C3%A1rio_Ferrovi%C3%A1rio_Esporte_Clube_logo.svg.png", // Ferroviário (Brasil)
  "feyenoord": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Feyenoord_logo_since_2024.svg/500px-Feyenoord_logo_since_2024.svg.png", // Feyenoord (Holanda)
  "figueirense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Figueirense_Futebol_Clube.svg/500px-Figueirense_Futebol_Clube.svg.png", // Figueirense (Brasil)
  "fiorentina": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/ACF_Fiorentina_-_logo_%28Italy%2C_2022%29.svg/500px-ACF_Fiorentina_-_logo_%28Italy%2C_2022%29.svg.png", // Fiorentina (Itália)
  "flamengo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/Clube_de_Regatas_do_Flamengo_logo.svg/500px-Clube_de_Regatas_do_Flamengo_logo.svg.png", // Flamengo (Brasil)
  "flamurtari": "https://upload.wikimedia.org/wikipedia/pt/0/05/Flamurtari_Vlor%C3%AB_Club_Logo.png", // Flamurtari (Albânia)
  "floresta": "https://upload.wikimedia.org/wikipedia/pt/8/86/Floresta_Esporte_Clube.png", // Floresta (Brasil)
  "fluminense de feira": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Fluminense-de-feira.png/500px-Fluminense-de-feira.png", // Fluminense de Feira (Brasil)
  "folgore": "https://upload.wikimedia.org/wikipedia/commons/c/c7/Logo_SS_Folgore_Falciano.png", // Folgore (San Marino)
  "fortaleza": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/Fortaleza_Esporte_Clube_logo.svg/500px-Fortaleza_Esporte_Clube_logo.svg.png", // Fortaleza (Brasil)
  "fortuna sittard": "https://upload.wikimedia.org/wikipedia/pt/8/81/Fortuna_Sittard_logo.png", // Fortuna Sittard (Holanda)
  "foz do iguaçu": "https://upload.wikimedia.org/wikipedia/pt/c/c2/FOZ-FC-2014-229x300_%281%29.png", // Foz do Iguaçu (Brasil)
  "francs borains": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Logo_Francs_Borains.png/500px-Logo_Francs_Borains.png", // Francs Borains (Bélgica)
  "fredrikstad": "https://thumb.wikimedia.org/wikipedia/en/thumb/9/93/Fredrikstad_FK_logo.svg/500px-Fredrikstad_FK_logo.svg.png", // Fredrikstad (Noruega)
  "fulham": "https://thumb.wikimedia.org/wikipedia/en/thumb/e/eb/Fulham_FC_%28shield%29.svg/500px-Fulham_FC_%28shield%29.svg.png", // Fulham (Inglaterra)
  "futebol com vida": "https://upload.wikimedia.org/wikipedia/pt/5/5a/EscudoFutvida.png", // Futebol Com Vida (Brasil)
  "future stars": "https://thumb.wikimedia.org/wikipedia/en/thumb/1/1f/Future_Stars_of_Wrestling_logo.png/500px-Future_Stars_of_Wrestling_logo.png", // Future Stars (Bahamas)
  "gabala": "https://upload.wikimedia.org/wikipedia/pt/7/75/Gabalafk.png", // Gabala (Azerbaijão)
  "gais": "https://thumb.wikimedia.org/wikipedia/en/thumb/a/a3/GAIS_logo.svg/500px-GAIS_logo.svg.png", // GAIS (Suécia)
  "galatasaray": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Galatasaray_Sports_Club_Logo.svg/500px-Galatasaray_Sports_Club_Logo.svg.png", // Galatasaray (Turquia)
  "galo maringá": "https://upload.wikimedia.org/wikipedia/pt/2/20/Galo_ADAP.png", // Galo Maringá (Brasil)
  "galícia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Gal%C3%ADcia_Esporte_Clube_logo.svg/500px-Gal%C3%ADcia_Esporte_Clube_logo.svg.png", // Galícia (Brasil)
  "gamba osaka": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Gamba_Osaka_logo.svg/500px-Gamba_Osaka_logo.svg.png", // Gamba Osaka (Japão)
  "gavião kyikatejê": "https://upload.wikimedia.org/wikipedia/pt/7/7f/Gavi%C3%A3o_Kyikatej%C3%AA_Futebol_Clube.png", // Gavião Kyikatejê (Brasil)
  "gaúcho": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/SC_Ga%C3%BAcho.png/500px-SC_Ga%C3%BAcho.png", // Gaúcho (Brasil)
  "genk": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Logo_KRC_Genk.png/500px-Logo_KRC_Genk.png", // Genk (Bélgica)
  "genoa": "https://upload.wikimedia.org/wikipedia/pt/0/04/GenoaCFC.png", // Genoa (Itália)
  "gent": "https://upload.wikimedia.org/wikipedia/pt/6/6c/KAA_Gent_new_logo.png", // Gent (Bélgica)
  "getafe": "https://upload.wikimedia.org/wikipedia/pt/7/7f/Getafe_logo.png", // Getafe (Espanha)
  "gil vicente": "https://upload.wikimedia.org/wikipedia/pt/6/67/GilVicente_%282021%29.png", // Gil Vicente (Portugal)
  "gimnasia la plata": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Escudo_del_Club_de_Gimnasia_y_Esgrima_La_Plata_%28v2026%29.svg/500px-Escudo_del_Club_de_Gimnasia_y_Esgrima_La_Plata_%28v2026%29.svg.png", // Gimnasia La Plata (Argentina)
  "gimnasia mendoza": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Escudo_Club_Atl%C3%A9tico_Gimnasia_y_Esgrima_Mendoza.png/500px-Escudo_Club_Atl%C3%A9tico_Gimnasia_y_Esgrima_Mendoza.png", // Gimnasia Mendoza (Argentina)
  "girona": "https://upload.wikimedia.org/wikipedia/pt/5/5d/Girona_FC.png", // Girona (Espanha)
  "glenavon": "https://upload.wikimedia.org/wikipedia/pt/d/dd/Glenavon.png", // Glenavon (Irlanda do Norte)
  "glória": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Gloria-logo.png/500px-Gloria-logo.png", // Glória (Brasil)
  "gnistan": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/IF_Gnistan_logo.svg/500px-IF_Gnistan_logo.svg.png", // Gnistan (Finlândia)
  "go ahead eagles": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Go_Ahead_Eagles_logo.svg/500px-Go_Ahead_Eagles_logo.svg.png", // Go Ahead Eagles (Holanda)
  "goianésia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Escudo_Goian%C3%A9sia_EC.png/500px-Escudo_Goian%C3%A9sia_EC.png", // Goianésia (Brasil)
  "goiatuba": "https://upload.wikimedia.org/wikipedia/pt/e/ed/Goiatuba_Esporte_Clube_logo.png", // Goiatuba (Brasil)
  "goiás": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Goi%C3%A1s_Esporte_Clube_logo.svg/500px-Goi%C3%A1s_Esporte_Clube_logo.svg.png", // Goiás (Brasil)
  "goiânia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Goiania_EC.svg/500px-Goiania_EC.svg.png", // Goiânia (Brasil)
  "goytacaz": "https://upload.wikimedia.org/wikipedia/commons/9/92/Goytacaz_Futebol_Clube.png", // Goytacaz (Brasil)
  "grapiúna": "https://upload.wikimedia.org/wikipedia/pt/4/43/Grapi%C3%BAnaAC.png", // Grapiúna (Brasil)
  "grenoble": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/Logo_Universit%C3%A9_Grenoble_Alpes_2020.svg/500px-Logo_Universit%C3%A9_Grenoble_Alpes_2020.svg.png", // Grenoble (França)
  "groningen": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/FC_Groningen_logo.svg/500px-FC_Groningen_logo.svg.png", // Groningen (Holanda)
  "grêmio": "https://upload.wikimedia.org/wikipedia/pt/a/af/Gr%C3%AAmio_Barueri.png", // Grêmio (Brasil)
  "grêmio novorizontino": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Gr%C3%AAmio_Esportivo_Novorizontino_logo_%281973%E2%80%931999%29.svg/500px-Gr%C3%AAmio_Esportivo_Novorizontino_logo_%281973%E2%80%931999%29.svg.png", // Grêmio Novorizontino (Brasil)
  "guarani": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Guarani_Futebol_Clube_logo.svg/500px-Guarani_Futebol_Clube_logo.svg.png", // Guarani (Brasil)
  "guarani de juazeiro": "https://upload.wikimedia.org/wikipedia/pt/e/ee/Escudo_do_Guarani_de_Juazeiro.png", // Guarani de Juazeiro (Brasil)
  "guarani de palhoça": "https://upload.wikimedia.org/wikipedia/pt/a/aa/GuaraniPalhoca.png", // Guarani de Palhoça (Brasil)
  "guarani de venâncio aires": "https://upload.wikimedia.org/wikipedia/pt/3/3e/Guarani-VA.png", // Guarani de Venâncio Aires (Brasil)
  "guarani-mg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Escudoguaranimg.png/500px-Escudoguaranimg.png", // Guarani-MG (Brasil)
  "guarany de bagé": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Guarany_Futebol_Clube.svg/500px-Guarany_Futebol_Clube.svg.png", // Guarany de Bagé (Brasil)
  "guarany de sobral": "https://upload.wikimedia.org/wikipedia/pt/b/b8/Escudo_do_Guarany_Sporting_Club.png", // Guarany de Sobral (Brasil)
  "guaynabo fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/Guaynabo_FC_logo.svg/500px-Guaynabo_FC_logo.svg.png", // Guaynabo FC (Porto Rico)
  "guingamp": "https://upload.wikimedia.org/wikipedia/pt/f/fd/EAGuingamp_Logo2014.png", // Guingamp (França)
  "guyana defence force": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Guyana_Defence_Force_Crest.svg/500px-Guyana_Defence_Force_Crest.svg.png", // Guyana Defence Force (Guiana)
  "gv san josé": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Escudo_GV_Club_Deportivo_San_Jos%C3%A9_PNG.png/500px-Escudo_GV_Club_Deportivo_San_Jos%C3%A9_PNG.png", // GV San José (Bolívia)
  "göztepe": "https://upload.wikimedia.org/wikipedia/pt/5/5b/G%C3%B6ztepe_logo.png", // Göztepe (Turquia)
  "gżira united": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/Gziraunitedlogo.jpg/500px-Gziraunitedlogo.jpg", // Gżira United (Malta)
  "hajduk split": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/HNK_Hajduk_Split_logo.svg/500px-HNK_Hajduk_Split_logo.svg.png", // Hajduk Split (Croácia)
  "hamburger sv": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Hamburger_SV_logo.svg/500px-Hamburger_SV_logo.svg.png", // Hamburger SV (Alemanha)
  "hang sai": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Logo_ng%C3%A2n_h%C3%A0ng_Scb.png/500px-Logo_ng%C3%A2n_h%C3%A0ng_Scb.png", // Hang Sai (Macau)
  "hannover 96": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/Hannover_96_Logo.svg/500px-Hannover_96_Logo.svg.png", // Hannover 96 (Alemanha)
  "hapoel haifa": "https://thumb.wikimedia.org/wikipedia/pt/thumb/e/e4/Hapoel_Haifa_New_Logo.png/500px-Hapoel_Haifa_New_Logo.png", // Hapoel Haifa (Israel)
  "hapoel petah tikva": "https://upload.wikimedia.org/wikipedia/pt/6/63/Hapoel_Petach_Tikva_logo.png", // Hapoel Petah Tikva (Israel)
  "hapoel tel aviv": "https://upload.wikimedia.org/wikipedia/pt/5/52/Hapoel_Tel_Aviv_Logo.png", // Hapoel Tel Aviv (Israel)
  "hard rock": "https://upload.wikimedia.org/wikipedia/commons/4/45/HardRockLogo.jpg", // Hard Rock (Granada)
  "harju laagri": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Harjujk_logo.png/500px-Harjujk_logo.png", // Harju Laagri (Estônia)
  "hartford athletic": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/Logo_of_Hartford_Athletic.svg/500px-Logo_of_Hartford_Athletic.svg.png", // Hartford Athletic (Estados Unidos)
  "heart of midlothian": "https://upload.wikimedia.org/wikipedia/pt/f/f9/Heart_of_Midlothian_FC_logo.png", // Heart of Midlothian (Escócia)
  "heerenveen": "https://upload.wikimedia.org/wikipedia/pt/e/e7/SC_Heerenveen.png", // Heerenveen (Holanda)
  "hegelmann": "https://upload.wikimedia.org/wikipedia/pt/3/3d/FC_Hegelmann_logo.png", // Hegelmann (Lituânia)
  "heidenheim": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/1._FC_Heidenheim_1846.svg/500px-1._FC_Heidenheim_1846.svg.png", // Heidenheim (Alemanha)
  "hellas verona": "https://upload.wikimedia.org/wikipedia/pt/9/9a/Hellas_Verona.png", // Hellas Verona (Itália)
  "helmond sport": "https://upload.wikimedia.org/wikipedia/pt/5/5e/Helmond_Sport_logo.png", // Helmond Sport (Holanda)
  "heracles almelo": "https://upload.wikimedia.org/wikipedia/pt/5/56/Heracles_Almelo_logo.jpg", // Heracles Almelo (Holanda)
  "hercílio luz": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Herc%C3%ADlio_Luz.png/500px-Herc%C3%ADlio_Luz.png", // Hercílio Luz (Brasil)
  "hertha berlin": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Hertha_BSC_Logo_2012.svg/500px-Hertha_BSC_Logo_2012.svg.png", // Hertha Berlin (Alemanha)
  "hibernian": "https://upload.wikimedia.org/wikipedia/pt/d/d9/Hibernian_Football_Club_logo.png", // Hibernian (Escócia)
  "hibernians": "https://upload.wikimedia.org/wikipedia/pt/0/0f/Hibernians_F.C.png", // Hibernians (Malta)
  "hjk helsinki": "https://upload.wikimedia.org/wikipedia/pt/e/ec/HJK_Helsinki_Logo.png", // HJK Helsinki (Finlândia)
  "hoffenheim": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Logo_TSG_Hoffenheim.svg/500px-Logo_TSG_Hoffenheim.svg.png", // Hoffenheim (Alemanha)
  "holstein kiel": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/Holstein_Kiel_Logo.svg/500px-Holstein_Kiel_Logo.svg.png", // Holstein Kiel (Alemanha)
  "hope internacional": "https://upload.wikimedia.org/wikipedia/pt/5/5f/Hope_Internacional-PR_%28BRA%29.png", // Hope Internacional (Brasil)
  "horizonte": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Horizonte_Futebol_Clube.png/500px-Horizonte_Futebol_Clube.png", // Horizonte (Brasil)
  "houston dynamo fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Houston_Dynamo_FC_logo.svg/500px-Houston_Dynamo_FC_logo.svg.png", // Houston Dynamo FC (Estados Unidos/Canadá)
  "hradec králové": "https://upload.wikimedia.org/wikipedia/pt/4/4d/FC_Hradec_Kr%C3%A1lov%C3%A9_logo.png", // Hradec Králové (República Tcheca)
  "hull city": "https://upload.wikimedia.org/wikipedia/pt/e/ee/Hull_City_AFC_new_logo.png", // Hull City (Inglaterra)
  "huracán": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Emblema_oficial_del_Club_Atl%C3%A9tico_Hurac%C3%A1n.svg/500px-Emblema_oficial_del_Club_Atl%C3%A9tico_Hurac%C3%A1n.svg.png", // Huracán (Argentina)
  "hurricanes": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Miami_Hurricanes_logo.svg/500px-Miami_Hurricanes_logo.svg.png", // Hurricanes (Granada)
  "häcken": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Hacken_logo.svg/500px-Hacken_logo.svg.png", // Häcken (Suécia)
  "hércules": "https://upload.wikimedia.org/wikipedia/commons/e/ee/Inter_X_Fluminense_-_2025-07-30_1_%28H%C3%A9rcules%29.png", // Hércules (El Salvador)
  "icasa": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Escudo_da_Associa%C3%A7%C3%A3o_Desportiva_Recreativa_Cultural_Icasa.svg/500px-Escudo_da_Associa%C3%A7%C3%A3o_Desportiva_Recreativa_Cultural_Icasa.svg.png", // Icasa (Brasil)
  "ilves": "https://upload.wikimedia.org/wikipedia/pt/7/7e/Ilves_Logo.png", // Ilves (Finlândia)
  "independente": "https://upload.wikimedia.org/wikipedia/pt/8/8e/Independente_limeira.png", // Independente (Brasil)
  "independiente": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Escudo_del_Club_Atl%C3%A9tico_Independiente.svg/500px-Escudo_del_Club_Atl%C3%A9tico_Independiente.svg.png", // Independiente (Argentina)
  "independiente del valle": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/Club_de_Alto_Rendimiento_Especializado_Independiente_del_Valle_logo.svg/500px-Club_de_Alto_Rendimiento_Especializado_Independiente_del_Valle_logo.svg.png", // Independiente del Valle (Equador)
  "independiente medellín": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Deportivo_Independiente_Medell%C3%ADn_logo_%282026%2C_official%29.svg/500px-Deportivo_Independiente_Medell%C3%ADn_logo_%282026%2C_official%29.svg.png", // Independiente Medellín (Colômbia)
  "independiente petrolero": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Escudo_Club_Independiente_Petrolero.png/500px-Escudo_Club_Independiente_Petrolero.png", // Independiente Petrolero (Bolívia)
  "independiente rivadavia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Escudo_del_Club_Independiente_Rivadavia.svg/500px-Escudo_del_Club_Independiente_Rivadavia.svg.png", // Independiente Rivadavia (Argentina)
  "inhumas": "https://upload.wikimedia.org/wikipedia/pt/d/da/InhumasEC.png", // Inhumas (Brasil)
  "instituto": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Instituto_acc_cordoba_logo.svg/500px-Instituto_acc_cordoba_logo.svg.png", // Instituto (Argentina)
  "inter club d'escaldes": "https://upload.wikimedia.org/wikipedia/commons/c/c7/Inter_d%27Escaldes_logo.png", // Inter Club d'Escaldes (Andorra)
  "inter de lages": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/Inter-de-lages-escudo.png/500px-Inter-de-lages-escudo.png", // Inter de Lages (Brasil)
  "inter de milão": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/FC_Internazionale_Milano_2021.svg/500px-FC_Internazionale_Milano_2021.svg.png", // Inter de Milão (Itália)
  "inter de minas": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/InterTV_Logo_2025.webp/500px-InterTV_Logo_2025.webp", // Inter de Minas (Brasil)
  "inter turku": "https://upload.wikimedia.org/wikipedia/pt/8/88/FC_Inter_Turku_logo.png", // Inter Turku (Finlândia)
  "internacional": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Sport_Club_Internacional_logo.svg/500px-Sport_Club_Internacional_logo.svg.png", // Internacional (Brasil)
  "internacional de bogotá": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Logo_oficial_Internacional_de_Bogot%C3%A1.png/500px-Logo_oficial_Internacional_de_Bogot%C3%A1.png", // Internacional de Bogotá (Colômbia)
  "ipatinga": "https://upload.wikimedia.org/wikipedia/pt/9/95/IpatingaFC.png", // Ipatinga (Brasil)
  "iraty": "https://upload.wikimedia.org/wikipedia/pt/3/32/IratySC.png", // Iraty (Brasil)
  "ironi kiryat shmona": "https://upload.wikimedia.org/wikipedia/pt/d/d1/Hapoel_Ironi_Kiryat_Shmona_badge.png", // Ironi Kiryat Shmona (Israel)
  "irtysh pavlodar": "https://upload.wikimedia.org/wikipedia/pt/4/40/FC_Irtysh.png", // Irtysh Pavlodar (Cazaquistão)
  "isi dangkor senchey": "https://upload.wikimedia.org/wikipedia/commons/4/42/ISI_Dangkor_senchey_FC.png", // ISI Dangkor Senchey (Camboja)
  "isloch": "https://upload.wikimedia.org/wikipedia/pt/7/79/FC_Isloch_Logo.png", // Isloch (Bielorrússia)
  "istiqlal": "https://upload.wikimedia.org/wikipedia/commons/7/7a/Logo_-_Parti_de_l%27Istiqlal.png", // Istiqlal (Afeganistão)
  "istra 1961": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/NKIstra1961_logo.svg/500px-NKIstra1961_logo.svg.png", // Istra 1961 (Croácia)
  "itabaiana": "https://upload.wikimedia.org/wikipedia/commons/b/b8/Associa%C3%A7%C3%A3o_Ol%C3%ADmpica_de_Itabaiana_logo.png", // Itabaiana (Brasil)
  "itapipoca": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Bras%C3%A3o_Itapipoca_2026.png/500px-Bras%C3%A3o_Itapipoca_2026.png", // Itapipoca (Brasil)
  "itapirense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Escudo_Oficial_da_Sociedade_Esportiva_Itapirense.svg/500px-Escudo_Oficial_da_Sociedade_Esportiva_Itapirense.svg.png", // Itapirense (Brasil)
  "ituano": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/Ituano_Futebol_Clube_logo.svg/500px-Ituano_Futebol_Clube_logo.svg.png", // Ituano (Brasil)
  "itumbiara": "https://upload.wikimedia.org/wikipedia/pt/e/e7/ItumbiaraEC.png", // Itumbiara (Brasil)
  "itupiranga": "https://upload.wikimedia.org/wikipedia/pt/0/04/SCItupiranga.png", // Itupiranga (Brasil)
  "izabelense": "https://upload.wikimedia.org/wikipedia/pt/1/1d/ACIzabelense.png", // Izabelense (Brasil)
  "i̇stanbul başakşehir": "https://upload.wikimedia.org/wikipedia/pt/5/52/%C4%B0stanbul_Ba%C5%9Fak%C5%9Fehir_F.K._logo.png", // İstanbul Başakşehir (Turquia)
  "jacuipense": "https://upload.wikimedia.org/wikipedia/pt/3/3d/ECJacuipense.png", // Jacuipense (Brasil)
  "jaguar": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Atari_Jaguar_logo.svg/500px-Atari_Jaguar_logo.svg.png", // Jaguar (Brasil)
  "jarabacoa fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Jarabacoa_FC_logo.png/500px-Jarabacoa_FC_logo.png", // Jarabacoa FC (República Dominicana)
  "jaraguá": "https://upload.wikimedia.org/wikipedia/pt/b/b6/SCJaragu%C3%A1SC.png", // Jaraguá (Brasil)
  "jaro": "https://upload.wikimedia.org/wikipedia/pt/1/13/FF_Jaro_logo.png", // Jaro (Finlândia)
  "jerudong fc": "https://upload.wikimedia.org/wikipedia/commons/8/8a/Jerudong_FC.png", // Jerudong FC (Brunei)
  "joinville": "https://upload.wikimedia.org/wikipedia/pt/3/31/Joinville-SC.png", // Joinville (Brasil)
  "jong utrecht": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/Logo_FC_Utrecht.svg/500px-Logo_FC_Utrecht.svg.png", // Jong Utrecht (Holanda)
  "js kabylie": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/Logo_JS_Kabylie.svg/500px-Logo_JS_Kabylie.svg.png", // JS Kabylie (Argélia)
  "junior": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Junior_Barranquilla_logo.svg/500px-Junior_Barranquilla_logo.svg.png", // Junior (Colômbia)
  "juvenes/dogana": "https://thumb.wikimedia.org/wikipedia/en/thumb/3/3e/A.C._JuvenesDogana_logo.png/500px-A.C._JuvenesDogana_logo.png", // Juvenes/Dogana (San Marino)
  "juventud": "https://upload.wikimedia.org/wikipedia/commons/e/e8/Juventud_de_Las_Piedras.png", // Juventud (Uruguai)
  "juventude": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Esporte_Clube_Juventude_logo.svg/500px-Esporte_Clube_Juventude_logo.svg.png", // Juventude (Brasil)
  "juventus": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/Juventus_FC_-_logo_black_%28Italy%2C_2020%29.svg/500px-Juventus_FC_-_logo_black_%28Italy%2C_2020%29.svg.png", // Juventus (Itália)
  "juventus de jaraguá": "https://upload.wikimedia.org/wikipedia/pt/2/28/Juventus_de_Jaragu%C3%A1-SC.png", // Juventus de Jaraguá (Brasil)
  "juventus-sp": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e5/Juventus_da_Mooca.svg/500px-Juventus_da_Mooca.svg.png", // Juventus-SP (Brasil)
  "kairat": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/FCKairat_logo.png/500px-FCKairat_logo.png", // Kairat (Cazaquistão)
  "kaisar": "https://thumb.wikimedia.org/wikipedia/pt/thumb/7/7d/FC_Kaisar_logo.svg/500px-FC_Kaisar_logo.svg.png", // Kaisar (Cazaquistão)
  "kapaz": "https://upload.wikimedia.org/wikipedia/pt/3/38/Kapaz_PFK_logo.png", // Kapaz (Azerbaijão)
  "karlsruher sc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Karlsruher_SC_Logo_2.svg/500px-Karlsruher_SC_Logo_2.svg.png", // Karlsruher SC (Alemanha)
  "karpaty lviv": "https://upload.wikimedia.org/wikipedia/pt/1/1f/FC_Karpaty_Lviv.png", // Karpaty Lviv (Ucrânia)
  "kawkab marrakech": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Kawkab_Marrakech_%28_KACM_%29_Logo_png.png/500px-Kawkab_Marrakech_%28_KACM_%29_Logo_png.png", // Kawkab Marrakech (Marrocos)
  "kayserispor": "https://upload.wikimedia.org/wikipedia/pt/6/66/Kayserispor_eski_logo.png", // Kayserispor (Turquia)
  "kfum oslo": "https://thumb.wikimedia.org/wikipedia/en/thumb/0/0e/KFUM-Kameratene_logo.svg/500px-KFUM-Kameratene_logo.svg.png", // KFUM Oslo (Noruega)
  "kilmarnock": "https://upload.wikimedia.org/wikipedia/pt/3/36/KilmarnockLogo.png", // Kilmarnock (Escócia)
  "kisvárda": "https://upload.wikimedia.org/wikipedia/pt/4/4e/Kisv%C3%A1rda_FC_logo.png", // Kisvárda (Hungria)
  "kmc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/KMCLogo2017_-_4_Color.png/500px-KMCLogo2017_-_4_Color.png", // KMC (Tanzânia)
  "kortrijk": "https://upload.wikimedia.org/wikipedia/pt/7/7b/KV_Kortrijk_Logo_2016.png", // Kortrijk (Bélgica)
  "krasnodar": "https://upload.wikimedia.org/wikipedia/pt/f/fd/FC_Krasnodar_2016_logo.png", // Krasnodar (Rússia)
  "kuching city": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Logo_Kuching_City_FC.jpg/500px-Logo_Kuching_City_FC.jpg", // Kuching City (Malásia)
  "kuressaare": "https://upload.wikimedia.org/wikipedia/pt/7/70/Kuressaare.png", // Kuressaare (Estônia)
  "kuwait sc": "https://thumb.wikimedia.org/wikipedia/en/thumb/4/4a/Kuwait_Sporting_Club_logo.png/500px-Kuwait_Sporting_Club_logo.png", // Kuwait SC (Kuwait)
  "la galaxy": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/LA_Galaxy_logo_%282026%29.svg/500px-LA_Galaxy_logo_%282026%29.svg.png", // LA Galaxy (Estados Unidos/Canadá)
  "lagarto": "https://upload.wikimedia.org/wikipedia/pt/e/e5/LagartoFC.png", // Lagarto (Brasil)
  "lahti": "https://upload.wikimedia.org/wikipedia/pt/6/64/FC_Lahti_logo.png", // Lahti (Finlândia)
  "lanús": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Escudo_de_Lan%C3%BAs_%28sin_estrellas%29.svg/500px-Escudo_de_Lan%C3%BAs_%28sin_estrellas%29.svg.png", // Lanús (Argentina)
  "laranja mecânica": "https://upload.wikimedia.org/wikipedia/pt/d/dd/EC_Laranja.png", // Laranja Mecânica (Brasil)
  "las vegas lights fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Logo_of_Las_Vegas_Lights_FC.svg/500px-Logo_of_Las_Vegas_Lights_FC.svg.png", // Las Vegas Lights FC (Estados Unidos)
  "lask": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/LASK-Logo_2023.svg/500px-LASK-Logo_2023.svg.png", // LASK (Áustria)
  "lausanne-sport": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/FC_Lausanne-Sport_logo.svg/500px-FC_Lausanne-Sport_logo.svg.png", // Lausanne-Sport (Suíça)
  "laval": "https://upload.wikimedia.org/wikipedia/pt/3/3d/Stade_Lavallois_Mayenne_FC.png", // Laval (França)
  "lazio": "https://thumb.wikimedia.org/wikipedia/pt/thumb/4/44/SS_Lazio_escudo.svg/500px-SS_Lazio_escudo.svg.png", // Lazio (Itália)
  "le havre": "https://upload.wikimedia.org/wikipedia/pt/3/3d/Le_Havre_AC_logo.png", // Le Havre (França)
  "le mans": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/24_Hours_of_Le_Mans_logo_%28since_2014%29.svg/500px-24_Hours_of_Le_Mans_logo_%28since_2014%29.svg.png", // Le Mans (França)
  "leeds united": "https://upload.wikimedia.org/wikipedia/pt/0/05/Leeds_United_Logo.png", // Leeds United (Inglaterra)
  "leganés": "https://upload.wikimedia.org/wikipedia/pt/2/2e/CD_Legan%C3%A9s.png", // Leganés (Espanha)
  "legia warszawa": "https://thumb.wikimedia.org/wikipedia/en/thumb/6/6d/Legia_Warsaw_logo.svg/500px-Legia_Warsaw_logo.svg.png", // Legia Warszawa (Polônia)
  "leicester city": "https://upload.wikimedia.org/wikipedia/pt/0/0e/LeicesterCity_logo2014.png", // Leicester City (Inglaterra)
  "leixões": "https://upload.wikimedia.org/wikipedia/pt/1/10/Logo_Leix%C3%B5es.png", // Leixões (Portugal)
  "lens": "https://upload.wikimedia.org/wikipedia/pt/8/8d/RC_Lens.png", // Lens (França)
  "leones fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/LEONES_FC.png/500px-LEONES_FC.png", // Leones FC (Equador)
  "levadiakos": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/APO_Levadiakos_%28logo%29.svg/500px-APO_Levadiakos_%28logo%29.svg.png", // Levadiakos (Grécia)
  "levante": "https://thumb.wikimedia.org/wikipedia/pt/thumb/f/f1/Levante_Uni%C3%B3n_Deportiva_logo.svg/500px-Levante_Uni%C3%B3n_Deportiva_logo.svg.png", // Levante (Espanha)
  "levski sofia": "https://thumb.wikimedia.org/wikipedia/en/thumb/e/e6/Levski_Sofia_crest_%282026%29.svg/500px-Levski_Sofia_crest_%282026%29.svg.png", // Levski Sofia (Bulgária)
  "leônico": "https://upload.wikimedia.org/wikipedia/commons/8/8f/Associacao_desportiva_leonico_logo.jpg", // Leônico (Brasil)
  "libertad": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/Club_Libertad.png/500px-Club_Libertad.png", // Libertad (Paraguai)
  "libertad fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Escudo_LibertadSFC.png/500px-Escudo_LibertadSFC.png", // Libertad FC (Equador)
  "liepāja": "https://upload.wikimedia.org/wikipedia/pt/b/bb/FK_Liepaja_logo.png", // Liepāja (Letônia)
  "lierse": "https://upload.wikimedia.org/wikipedia/pt/3/34/Lierse_SK_Logo.png", // Lierse (Bélgica)
  "lille": "https://thumb.wikimedia.org/wikipedia/pt/thumb/7/74/Lille_osc.png/500px-Lille_osc.png", // Lille (França)
  "linense": "https://upload.wikimedia.org/wikipedia/pt/8/8b/Linense-logo.png", // Linense (Brasil)
  "liverpool": "https://thumb.wikimedia.org/wikipedia/pt/thumb/0/0c/Liverpool_FC.svg/500px-Liverpool_FC.svg.png", // Liverpool (Inglaterra)
  "livingston": "https://upload.wikimedia.org/wikipedia/pt/f/f8/Livingston_FC_club_badge_new.png", // Livingston (Escócia)
  "lokomotiv plovdiv": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/PFC_Lokomotiv_Plovdiv_Logo.svg/500px-PFC_Lokomotiv_Plovdiv_Logo.svg.png", // Lokomotiv Plovdiv (Bulgária)
  "lokomotiv sofia": "https://upload.wikimedia.org/wikipedia/pt/1/1a/Loko_sofia_logo.png", // Lokomotiv Sofia (Bulgária)
  "londrina": "https://upload.wikimedia.org/wikipedia/pt/9/96/Londrina_EC.png", // Londrina (Brasil)
  "lorient": "https://upload.wikimedia.org/wikipedia/pt/a/a6/FC_Lorient.png", // Lorient (França)
  "los angeles fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Los_Angeles_Football_Club.svg/500px-Los_Angeles_Football_Club.svg.png", // Los Angeles FC (Estados Unidos/Canadá)
  "louisville city fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Louisville_City_FC_2020_logo_primary.svg/500px-Louisville_City_FC_2020_logo_primary.svg.png", // Louisville City FC (Estados Unidos)
  "lugano": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Logo_FC_Lugano_2025.svg/500px-Logo_FC_Lugano_2025.svg.png", // Lugano (Suíça)
  "lusitânia lourosa": "https://upload.wikimedia.org/wikipedia/pt/c/cc/Lusit%C3%A2nia_FC.png", // Lusitânia Lourosa (Portugal)
  "luverdense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Luverdense_%283_stars%29.png/500px-Luverdense_%283_stars%29.png", // Luverdense (Brasil)
  "luzern": "https://upload.wikimedia.org/wikipedia/pt/7/71/FC-Luzern.png", // Luzern (Suíça)
  "macará": "https://upload.wikimedia.org/wikipedia/commons/5/57/Macara_6.png", // Macará (Equador)
  "macaé": "https://upload.wikimedia.org/wikipedia/pt/0/04/Maca%C3%A9_Esporte_FC.png", // Macaé (Brasil)
  "maccabi haifa": "https://upload.wikimedia.org/wikipedia/pt/2/2b/Maccabi_Haifa_FC.png", // Maccabi Haifa (Israel)
  "maccabi netanya": "https://upload.wikimedia.org/wikipedia/pt/7/75/Netanyalogo.png", // Maccabi Netanya (Israel)
  "machida zelvia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/FC_Machida_Zelvia_%28logo%29.svg/500px-FC_Machida_Zelvia_%28logo%29.svg.png", // Machida Zelvia (Japão)
  "madureira": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/Madureira_EC_%28RJ%29.svg/500px-Madureira_EC_%28RJ%29.svg.png", // Madureira (Brasil)
  "maguary": "https://upload.wikimedia.org/wikipedia/pt/d/d6/Sport_Club_Maguary.png", // Maguary (Brasil)
  "mainz 05": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/1._FSV_Mainz_05_logo.svg/500px-1._FSV_Mainz_05_logo.svg.png", // Mainz 05 (Alemanha)
  "mallorca": "https://upload.wikimedia.org/wikipedia/pt/1/1d/RCD_Mallorca.png", // Mallorca (Espanha)
  "malmö ff": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Malmo_FF_logo.svg/500px-Malmo_FF_logo.svg.png", // Malmö FF (Suécia)
  "mamer 32": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/FC_Mamer_32_%28logo%29.svg/500px-FC_Mamer_32_%28logo%29.svg.png", // Mamer 32 (Luxemburgo)
  "mamoré": "https://upload.wikimedia.org/wikipedia/pt/d/d6/ECMamore.png", // Mamoré (Brasil)
  "manauara": "https://upload.wikimedia.org/wikipedia/commons/9/95/Manauara_EC-AM_%28BRA%29_logo.png", // Manauara (Brasil)
  "manchester city": "https://upload.wikimedia.org/wikipedia/pt/0/02/Manchester_City_Football_Club.png", // Manchester City (Inglaterra)
  "manchester united": "https://upload.wikimedia.org/wikipedia/pt/b/b6/Manchester_United_FC_logo.png", // Manchester United (Inglaterra)
  "mantova": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Logo_Mantova_1911.svg/500px-Logo_Mantova_1911.svg.png", // Mantova (Itália)
  "maracanã": "https://upload.wikimedia.org/wikipedia/commons/4/45/Maracan%C3%A3_%282025%29_logo.png", // Maracanã (Brasil)
  "maranguape": "https://upload.wikimedia.org/wikipedia/commons/d/d3/Escudo_do_Maranguape_com_Estrelas.png", // Maranguape (Brasil)
  "maranhão": "https://upload.wikimedia.org/wikipedia/pt/6/6d/Maranh%C3%A3o_Atl%C3%A9tico_Clube.png", // Maranhão (Brasil)
  "marcílio dias": "https://upload.wikimedia.org/wikipedia/pt/3/3f/Clube_N%C3%A1utico_Marc%C3%ADlio_Dias.png", // Marcílio Dias (Brasil)
  "maribor": "https://upload.wikimedia.org/wikipedia/pt/a/a7/OK_Maribor%28logo%29.png", // Maribor (Eslovênia)
  "maricá": "https://upload.wikimedia.org/wikipedia/pt/b/bf/Esporte_Clube_Maric%C3%A1.png", // Maricá (Brasil)
  "maringá": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Escudo_do_Maring%C3%A1_FC_2026.png/500px-Escudo_do_Maring%C3%A1_FC_2026.png", // Maringá (Brasil)
  "marsaxlokk": "https://upload.wikimedia.org/wikipedia/pt/0/02/MarsaxlokkFC.png", // Marsaxlokk (Malta)
  "marseille": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Olympique_de_Marseille_2026_logo.svg/500px-Olympique_de_Marseille_2026_logo.svg.png", // Marseille (França)
  "marília": "https://upload.wikimedia.org/wikipedia/pt/a/af/MariliaFC.png", // Marília (Brasil)
  "mc el bayadh": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/MC_El_Bayadh_logo.png/500px-MC_El_Bayadh_logo.png", // MC El Bayadh (Argélia)
  "mc oran": "https://upload.wikimedia.org/wikipedia/commons/f/fc/MC_Oran_-_logo.png", // MC Oran (Argélia)
  "melgar": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/FBC_Melgar_de_Arequipa.svg/500px-FBC_Melgar_de_Arequipa.svg.png", // Melgar (Peru)
  "metropolitan fa": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Metropolitan_Football_Academy_%28Puerto_Rico%29_logo.svg/500px-Metropolitan_Football_Academy_%28Puerto_Rico%29_logo.svg.png", // Metropolitan FA (Porto Rico)
  "metropolitano": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/CA_Metropolitano_Escudo.png/500px-CA_Metropolitano_Escudo.png", // Metropolitano (Brasil)
  "metz": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/FC_Metz_2021_Logo.svg/500px-FC_Metz_2021_Logo.svg.png", // Metz (França)
  "middlesbrough": "https://upload.wikimedia.org/wikipedia/pt/8/8e/Middlesbrough_FC.png", // Middlesbrough (Inglaterra)
  "midtjylland": "https://upload.wikimedia.org/wikipedia/pt/2/2a/FC_Midtjylland_logo.png", // Midtjylland (Dinamarca)
  "milan": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Logo_of_AC_Milan.svg/500px-Logo_of_AC_Milan.svg.png", // Milan (Itália)
  "millonarios": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Millonarios_F%C3%BAtbol_Club_logo.svg/500px-Millonarios_F%C3%BAtbol_Club_logo.svg.png", // Millonarios (Colômbia)
  "millwall": "https://upload.wikimedia.org/wikipedia/pt/9/99/Millwall_football_club_logo.png", // Millwall (Inglaterra)
  "milsami orhei": "https://upload.wikimedia.org/wikipedia/pt/4/4f/Football_Club_Milsami_Orhei.png", // Milsami Orhei (Moldávia)
  "mineiros": "https://upload.wikimedia.org/wikipedia/pt/e/e4/MineirosEC.png", // Mineiros (Brasil)
  "minnesota united fc": "https://upload.wikimedia.org/wikipedia/commons/5/5f/Minnesota_United_2_logo.png", // Minnesota United FC (Estados Unidos/Canadá)
  "mirandés": "https://upload.wikimedia.org/wikipedia/pt/8/85/CD_Mirand%C3%A9s.png", // Mirandés (Espanha)
  "mirassol": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Mirassol.png/500px-Mirassol.png", // Mirassol (Brasil)
  "mixto": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Mixto_EC.svg/500px-Mixto_EC.svg.png", // Mixto (Brasil)
  "mjällby": "https://upload.wikimedia.org/wikipedia/pt/e/e6/Mjallby_AIF_logo.png", // Mjällby (Suécia)
  "modena": "https://upload.wikimedia.org/wikipedia/pt/1/1a/ModenaFC.png", // Modena (Itália)
  "molde": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Molde_Fotball_Logo.svg/500px-Molde_Fotball_Logo.svg.png", // Molde (Noruega)
  "monsoon": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Monsoon.png/500px-Monsoon.png", // Monsoon (Brasil)
  "montana": "https://upload.wikimedia.org/wikipedia/pt/2/2b/Hannah_Montana_Logo.PNG", // Montana (Bulgária)
  "monte azul": "https://thumb.wikimedia.org/wikipedia/pt/thumb/b/b1/Atl%C3%A9tico_Monte_Azul_logo.svg/500px-Atl%C3%A9tico_Monte_Azul_logo.svg.png", // Monte Azul (Brasil)
  "monterey bay fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Monterey_Bay_Football_Club_logo.svg/500px-Monterey_Bay_Football_Club_logo.svg.png", // Monterey Bay FC (Estados Unidos)
  "monterrey": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Club_de_F%C3%BAtbol_Monterrey_logo.svg/500px-Club_de_F%C3%BAtbol_Monterrey_logo.svg.png", // Monterrey (México)
  "montevideo city torque": "https://upload.wikimedia.org/wikipedia/commons/a/a8/City_Football_Group_Limited_%C2%AE.png", // Montevideo City Torque (Uruguai)
  "montevideo wanderers": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Escudo_del_Montevideo_Wanderers_Futbol_Club.png/500px-Escudo_del_Montevideo_Wanderers_Futbol_Club.png", // Montevideo Wanderers (Uruguai)
  "montpellier": "https://upload.wikimedia.org/wikipedia/pt/8/83/MontpellierHSC_logo.png", // Montpellier (França)
  "monza": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Logo_of_AC_Monza.png/500px-Logo_of_AC_Monza.png", // Monza (Itália)
  "moreirense": "https://thumb.wikimedia.org/wikipedia/pt/thumb/8/8c/Logo_Moreirense.svg/500px-Logo_Moreirense.svg.png", // Moreirense (Portugal)
  "morrinhos": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Morrinhos_FC.svg/500px-Morrinhos_FC.svg.png", // Morrinhos (Brasil)
  "mosta": "https://upload.wikimedia.org/wikipedia/commons/e/ed/FC_Mosta.png", // Mosta (Malta)
  "motherwell": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Motherwell_FC_crest.svg/500px-Motherwell_FC_crest.svg.png", // Motherwell (Escócia)
  "moto club": "https://upload.wikimedia.org/wikipedia/pt/6/64/Moto_Club_logo.png", // Moto Club (Brasil)
  "mtk budapest": "https://upload.wikimedia.org/wikipedia/pt/8/89/MTK_logo.png", // MTK Budapest (Hungria)
  "mura": "https://upload.wikimedia.org/wikipedia/pt/8/8d/NK_Mura_logo.png", // Mura (Eslovênia)
  "murata": "https://upload.wikimedia.org/wikipedia/pt/e/e2/SS_Murata_logo.png", // Murata (San Marino)
  "málaga": "https://upload.wikimedia.org/wikipedia/pt/c/c3/M%C3%A1laga_CF.png", // Málaga (Espanha)
  "nac breda": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Logo_NAC_Breda.svg/500px-Logo_NAC_Breda.svg.png", // NAC Breda (Holanda)
  "nacional": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/Nacional_AC_-_SP_-_06.svg/500px-Nacional_AC_-_SP_-_06.svg.png", // Nacional (Uruguai)
  "nacional de muriaé": "https://thumb.wikimedia.org/wikipedia/pt/thumb/7/7a/Nacional_de_Muria%C3%A9.svg/500px-Nacional_de_Muria%C3%A9.svg.png", // Nacional de Muriaé (Brasil)
  "nacional potosí": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/%22Club_Atl%C3%A9tico_Nacional_Potosi%22.png/500px-%22Club_Atl%C3%A9tico_Nacional_Potosi%22.png", // Nacional Potosí (Bolívia)
  "nacional-am": "https://upload.wikimedia.org/wikipedia/pt/a/af/Nacional_FC_Amazonas_2021.png", // Nacional-AM (Brasil)
  "nacional-pr": "https://upload.wikimedia.org/wikipedia/commons/5/58/NACNacionalCampoMourao.png", // Nacional-PR (Brasil)
  "nantes": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Logo_FC_Nantes_%28avec_fond%29_-_2019.svg/500px-Logo_FC_Nantes_%28avec_fond%29_-_2019.svg.png", // Nantes (França)
  "napredak kruševac": "https://upload.wikimedia.org/wikipedia/commons/9/9d/Napredak_new_logo.webp", // Napredak Kruševac (Sérvia)
  "nashville sc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/Nashville_SC_logo%2C_2020.svg/500px-Nashville_SC_logo%2C_2020.svg.png", // Nashville SC (Estados Unidos/Canadá)
  "nação esportes": "https://upload.wikimedia.org/wikipedia/commons/0/0a/Na%C3%A7%C3%A3oaraquari.png", // Nação Esportes (Brasil)
  "necaxa": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Club_Necaxa_Logo.svg/500px-Club_Necaxa_Logo.svg.png", // Necaxa (México)
  "nejmeh": "https://upload.wikimedia.org/wikipedia/en/e/eb/Nejmeh_Club_Beirut.png", // Nejmeh (Líbano)
  "neom": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Neom_Wellbeing_logo.png/500px-Neom_Wellbeing_logo.png", // Neom (Arábia Saudita)
  "new england revolution": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Logo_of_New_England_Revolution_%282021%29.svg/500px-Logo_of_New_England_Revolution_%282021%29.svg.png", // New England Revolution (Estados Unidos/Canadá)
  "new mexico united": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Logo_of_New_Mexico_United.svg/500px-Logo_of_New_Mexico_United.svg.png", // New Mexico United (Estados Unidos)
  "new york city fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Logo_New_York_City_FC_2025.svg/500px-Logo_New_York_City_FC_2025.svg.png", // New York City FC (Estados Unidos/Canadá)
  "newcastle united": "https://upload.wikimedia.org/wikipedia/pt/2/25/Newcastle_United_Logo.png", // Newcastle United (Inglaterra)
  "newell's old boys": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Escudo_del_Club_Atl%C3%A9tico_Newell%27s_Old_Boys_de_Rosario.svg/500px-Escudo_del_Club_Atl%C3%A9tico_Newell%27s_Old_Boys_de_Rosario.svg.png", // Newell's Old Boys (Argentina)
  "nice": "https://thumb.wikimedia.org/wikipedia/pt/thumb/d/d2/OGC_Nice.svg/500px-OGC_Nice.svg.png", // Nice (França)
  "niteroiense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Niteroiense_Futebol_Clube_logo.png/500px-Niteroiense_Futebol_Clube_logo.png", // Niteroiense (Brasil)
  "noah": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/FC_Noah-logo.png/500px-FC_Noah-logo.png", // Noah (Armênia)
  "nordsjælland": "https://upload.wikimedia.org/wikipedia/pt/d/d7/FC_Nordsjaelland_logo.png", // Nordsjælland (Dinamarca)
  "noroeste": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Esporte_Clube_Noroeste.svg/500px-Esporte_Clube_Noroeste.svg.png", // Noroeste (Brasil)
  "north": "https://upload.wikimedia.org/wikipedia/pt/8/8d/Logo_do_North_Esporte_Clube.png", // North (Brasil)
  "norwich city": "https://upload.wikimedia.org/wikipedia/pt/e/e2/Norwich_City_FC.png", // Norwich City (Inglaterra)
  "nottingham forest": "https://upload.wikimedia.org/wikipedia/pt/a/a2/Nottingham_Forest.png", // Nottingham Forest (Inglaterra)
  "nova cidade": "https://upload.wikimedia.org/wikipedia/pt/8/86/Nova_Cidade.png", // Nova Cidade (Brasil)
  "nova iguaçu": "https://upload.wikimedia.org/wikipedia/pt/7/7a/NovaIguacuFC.png", // Nova Iguaçu (Brasil)
  "novi pazar": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Fk-novi-pazar-logo.svg/500px-Fk-novi-pazar-logo.svg.png", // Novi Pazar (Sérvia)
  "novo esporte": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Esporte_Clube_Novo_Hamburgo.svg/500px-Esporte_Clube_Novo_Hamburgo.svg.png", // Novo Esporte (Brasil)
  "novo horizonte": "https://upload.wikimedia.org/wikipedia/pt/6/65/NovoHorizonteFC.png", // Novo Horizonte (Brasil)
  "novo horizonte-rs": "https://upload.wikimedia.org/wikipedia/pt/b/be/NovoHorizonteEsteio.png", // Novo Horizonte-RS (Brasil)
  "nsingizini hotspurs": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Nsingizini_Hotspurs_Official_green_lineLogo_22_2023_Design_001.png/500px-Nsingizini_Hotspurs_Official_green_lineLogo_22_2023_Design_001.png", // Nsingizini Hotspurs (Essuatíni)
  "náutico": "https://upload.wikimedia.org/wikipedia/pt/d/de/Simbolo-escudo-nautico.png", // Náutico (Brasil)
  "nõmme kalju": "https://upload.wikimedia.org/wikipedia/en/b/b4/N%C3%B5mme_Kalju_logo.png", // Nõmme Kalju (Estônia)
  "o&m fc": "https://upload.wikimedia.org/wikipedia/commons/3/32/O-M_FC_new_logo.png", // O&M FC (República Dominicana)
  "oeste brasil": "https://upload.wikimedia.org/wikipedia/pt/3/34/EscudoOesteBrasil.png", // Oeste Brasil (Brasil)
  "ofi crete": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/OFI_Cr%C3%A8te_%28ancien_logo%29.svg/500px-OFI_Cr%C3%A8te_%28ancien_logo%29.svg.png", // OFI Crete (Grécia)
  "okzhetpes": "https://upload.wikimedia.org/wikipedia/pt/5/54/FC_Okzhetpes_Logo.png", // Okzhetpes (Cazaquistão)
  "olaria": "https://thumb.wikimedia.org/wikipedia/pt/thumb/d/d4/Olaria_Atl%C3%A9tico_Clube.svg/500px-Olaria_Atl%C3%A9tico_Clube.svg.png", // Olaria (Brasil)
  "oleksandriya": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/FC_Oleksandriya_Logo.png/500px-FC_Oleksandriya_Logo.png", // Oleksandriya (Ucrânia)
  "olimpia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/Club_Olimpia_logo_%28official%29.svg/500px-Club_Olimpia_logo_%28official%29.svg.png", // Olimpia (Paraguai)
  "olympiacos": "https://upload.wikimedia.org/wikipedia/pt/8/82/Olympiacos_BC_logo.svg.png", // Olympiacos (Grécia)
  "olympiakos nicosia": "https://upload.wikimedia.org/wikipedia/pt/d/df/Olympiakos-Nicosia_LOGO.png", // Olympiakos Nicosia (Chipre)
  "olympique dcheira": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Olympique_dcheira_logo.jpg/500px-Olympique_dcheira_logo.jpg", // Olympique Dcheira (Marrocos)
  "once caldas": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Once_Caldas_logo.svg/500px-Once_Caldas_logo.svg.png", // Once Caldas (Colômbia)
  "orange county sc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/Orange_County_Soccer_Club_logo.svg/500px-Orange_County_Soccer_Club_logo.svg.png", // Orange County SC (Estados Unidos)
  "ordabasy": "https://upload.wikimedia.org/wikipedia/pt/b/be/Football_Club_Ordabasy_logo.png", // Ordabasy (Cazaquistão)
  "orenburg": "https://thumb.wikimedia.org/wikipedia/pt/thumb/1/1e/FK_Orenburg.svg/500px-FK_Orenburg.svg.png", // Orenburg (Rússia)
  "osasuna": "https://upload.wikimedia.org/wikipedia/pt/3/39/CA_Osasuna.png", // Osasuna (Espanha)
  "oxford united": "https://upload.wikimedia.org/wikipedia/pt/0/02/Oxford_United_FC.png", // Oxford United (Inglaterra)
  "pacatuba": "https://upload.wikimedia.org/wikipedia/pt/5/59/Pacatuba_Futebol_Clube.png", // Pacatuba (Brasil)
  "paderborn 07": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/SC_Paderborn_07_Logo_new.svg/500px-SC_Paderborn_07_Logo_new.svg.png", // Paderborn 07 (Alemanha)
  "padova": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Calcio_Padova_logo.svg/500px-Calcio_Padova_logo.svg.png", // Padova (Itália)
  "paide linnameeskond": "https://upload.wikimedia.org/wikipedia/pt/4/47/Paide_Linnameeskond_logo.png", // Paide Linnameeskond (Estônia)
  "paks": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Paksi_FC_%28Logo%29.svg/500px-Paksi_FC_%28Logo%29.svg.png", // Paks (Hungria)
  "palermo": "https://upload.wikimedia.org/wikipedia/pt/0/0b/US_Citt%C3%A0_di_Palermo_Logo.png", // Palermo (Itália)
  "palestino": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Escudo_Oficial_Palestino.png/500px-Escudo_Oficial_Palestino.png", // Palestino (Chile)
  "palmeiras": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Sociedade_Esportiva_Palmeiras_logo_%281_red_star%29.svg/500px-Sociedade_Esportiva_Palmeiras_logo_%281_red_star%29.svg.png", // Palmeiras (Brasil)
  "palmácia": "https://upload.wikimedia.org/wikipedia/pt/3/32/PalmaciaEC.png", // Palmácia (Brasil)
  "panambi": "https://upload.wikimedia.org/wikipedia/commons/d/d0/Escudo_SER_Panambi.gif", // Panambi (Brasil)
  "panathinaikos": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Panathinaikos_A.O._logo.svg/500px-Panathinaikos_A.O._logo.svg.png", // Panathinaikos (Grécia)
  "panetolikos": "https://upload.wikimedia.org/wikipedia/pt/8/85/Panetolikos_%282016_logo%29.png", // Panetolikos (Grécia)
  "panevėžys": "https://upload.wikimedia.org/wikipedia/pt/c/c9/FK_Panevezys_logo.png", // Panevėžys (Lituânia)
  "paok": "https://upload.wikimedia.org/wikipedia/pt/e/e7/PAOK_BC_logo.png", // PAOK (Grécia)
  "paracatu": "https://upload.wikimedia.org/wikipedia/commons/b/b7/ParacatuFC.png", // Paracatu (Brasil)
  "paragominas": "https://upload.wikimedia.org/wikipedia/pt/d/de/Paragominas_Futebol_Clube.png", // Paragominas (Brasil)
  "paranavaí": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/ACParanava%C3%AD.svg/500px-ACParanava%C3%AD.svg.png", // Paranavaí (Brasil)
  "paraná clube": "https://upload.wikimedia.org/wikipedia/pt/9/9f/Paran%C3%A1_Clube_logo.png", // Paraná Clube (Brasil)
  "parauapebas": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Escudo_Parauapebas_FC.png/500px-Escudo_Parauapebas_FC.png", // Parauapebas (Brasil)
  "pardubice": "https://upload.wikimedia.org/wikipedia/pt/4/40/FK_Pardubice_logo.png", // Pardubice (República Tcheca)
  "paris fc": "https://thumb.wikimedia.org/wikipedia/en/thumb/7/7c/Paris_Football_Club_logo_%282024%29.svg/500px-Paris_Football_Club_logo_%282024%29.svg.png", // Paris FC (França)
  "paris saint-germain": "https://thumb.wikimedia.org/wikipedia/pt/thumb/c/c2/Paris_Saint-Germain_F.C.svg/500px-Paris_Saint-Germain_F.C.svg.png", // Paris Saint-Germain (França)
  "parma": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Logo_Parma_Calcio_1913_%28adozione_2016%29.svg/500px-Logo_Parma_Calcio_1913_%28adozione_2016%29.svg.png", // Parma (Itália)
  "parnahyba": "https://upload.wikimedia.org/wikipedia/pt/3/3e/ParnahybaSportClub.png", // Parnahyba (Brasil)
  "partick thistle": "https://upload.wikimedia.org/wikipedia/pt/9/9d/Partick_Thistle_FC_logo.png", // Partick Thistle (Escócia)
  "partizan": "https://upload.wikimedia.org/wikipedia/pt/9/9b/FCPartizan_logo2014.png", // Partizan (Sérvia)
  "partizani": "https://upload.wikimedia.org/wikipedia/pt/7/71/FK_Partizani_Logo.png", // Partizani (Albânia)
  "passo fundo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Esporte_Clube_Passo_Fundo_logo.svg/500px-Esporte_Clube_Passo_Fundo_logo.svg.png", // Passo Fundo (Brasil)
  "patriotas": "https://upload.wikimedia.org/wikipedia/commons/8/80/PatriotasFC.png", // Patriotas (Brasil)
  "patrocinense": "https://upload.wikimedia.org/wikipedia/commons/3/39/Patrocinense.png", // Patrocinense (Brasil)
  "pau": "https://thumb.wikimedia.org/wikipedia/pt/thumb/1/17/Escuto_Esporte_Clube_Pau_Grande.png/500px-Escuto_Esporte_Clube_Pau_Grande.png", // Pau (França)
  "paysandu": "https://upload.wikimedia.org/wikipedia/pt/2/2f/PaysanduSC.png", // Paysandu (Brasil)
  "paços de ferreira": "https://upload.wikimedia.org/wikipedia/pt/3/3d/Futebol_Clube_Pa%C3%A7os_de_Ferreira.png", // Paços de Ferreira (Portugal)
  "pec zwolle": "https://upload.wikimedia.org/wikipedia/pt/a/a7/PECZwolle_logo2014.jpg", // PEC Zwolle (Holanda)
  "pedreira": "https://upload.wikimedia.org/wikipedia/pt/4/42/PedreiraEsporteClube.png", // Pedreira (Brasil)
  "pelotas": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Esporte_Clube_Pelotas.svg/500px-Esporte_Clube_Pelotas.svg.png", // Pelotas (Brasil)
  "penafiel": "https://upload.wikimedia.org/wikipedia/pt/e/ed/FC_Penafiel_Logo.png", // Penafiel (Portugal)
  "perth glory": "https://thumb.wikimedia.org/wikipedia/en/thumb/8/87/Perth_Glory_FC_logo.svg/500px-Perth_Glory_FC_logo.svg.png", // Perth Glory (Austrália)
  "pescara": "https://upload.wikimedia.org/wikipedia/pt/f/fa/Pescara_Calcio_logo.png", // Pescara (Itália)
  "petrocub hîncești": "https://upload.wikimedia.org/wikipedia/pt/b/bf/FC_Petrocub.png", // Petrocub Hîncești (Moldávia)
  "petrojet": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Petrojet-logo.png/500px-Petrojet-logo.png", // Petrojet (Egito)
  "petrolul ploiești": "https://upload.wikimedia.org/wikipedia/pt/1/1e/Siglapetrolul.png", // Petrolul Ploiești (Romênia)
  "petrópolis": "https://upload.wikimedia.org/wikipedia/pt/6/6f/Petr%C3%B3polis_Futebol_Clube_logo.png", // Petrópolis (Brasil)
  "peñarol": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Escudo_del_Club_Atl%C3%A9tico_Pe%C3%B1arol.svg/500px-Escudo_del_Club_Atl%C3%A9tico_Pe%C3%B1arol.svg.png", // Peñarol (Uruguai)
  "pinheirense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Escudo_do_pinheirense.png/500px-Escudo_do_pinheirense.png", // Pinheirense (Brasil)
  "pisa": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Logo_Pisa_Sporting_Club.svg/500px-Logo_Pisa_Sporting_Club.svg.png", // Pisa (Itália)
  "platense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Club_Alt%C3%A9tico_Platense_crest_%282025%29.svg/500px-Club_Alt%C3%A9tico_Platense_crest_%282025%29.svg.png", // Platense (Argentina)
  "pogoń szczecin": "https://upload.wikimedia.org/wikipedia/pt/1/16/Pogon_Szczecin_logo.png", // Pogoń Szczecin (Polônia)
  "ponte preta": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/Logo_AA_Ponte_Preta.svg/500px-Logo_AA_Ponte_Preta.svg.png", // Ponte Preta (Brasil)
  "portimonense": "https://upload.wikimedia.org/wikipedia/pt/1/1c/Logo_Portimonense.png", // Portimonense (Portugal)
  "portland timbers": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Portland_Timbers_logo.svg/500px-Portland_Timbers_logo.svg.png", // Portland Timbers (Estados Unidos/Canadá)
  "porto": "https://upload.wikimedia.org/wikipedia/pt/c/c5/F.C._Porto_logo.png", // Porto (Portugal)
  "portsmouth": "https://thumb.wikimedia.org/wikipedia/en/thumb/3/38/Portsmouth_FC_logo.svg/500px-Portsmouth_FC_logo.svg.png", // Portsmouth (Inglaterra)
  "portuguesa": "https://upload.wikimedia.org/wikipedia/pt/b/bd/Portuguesa_de_Crato.png", // Portuguesa (Brasil)
  "portuguesa londrinense": "https://upload.wikimedia.org/wikipedia/pt/3/39/EscudoPortuguesaLondrinense.png", // Portuguesa Londrinense (Brasil)
  "portuguesa santista": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Escudo_da_Portuguesa_Santista.png/500px-Escudo_da_Portuguesa_Santista.png", // Portuguesa Santista (Brasil)
  "pouso alegre": "https://upload.wikimedia.org/wikipedia/pt/9/99/Pouso_Alegre_Futebol_Clube.png", // Pouso Alegre (Brasil)
  "preston north end": "https://upload.wikimedia.org/wikipedia/pt/4/47/Preston_North_End_FC.png", // Preston North End (Inglaterra)
  "preußen münster": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/This_is_the_logo_for_SC_Preu%C3%9Fen_M%C3%BCnster.png/500px-This_is_the_logo_for_SC_Preu%C3%9Fen_M%C3%BCnster.png", // Preußen Münster (Alemanha)
  "primavera": "https://upload.wikimedia.org/wikipedia/pt/0/0c/Esporte_Clube_Primavera_logo.png", // Primavera (Brasil)
  "prishtina": "https://thumb.wikimedia.org/wikipedia/pt/thumb/b/b6/KF_Prishtina.svg/500px-KF_Prishtina.svg.png", // Prishtina (Kosovo)
  "progreso": "https://upload.wikimedia.org/wikipedia/commons/0/0a/Escudo_Club_Atl%C3%A9tico_Progreso.png", // Progreso (Uruguai)
  "prudentópolis": "https://upload.wikimedia.org/wikipedia/pt/e/ec/PrudentopolisFC.png", // Prudentópolis (Brasil)
  "psbs biak": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/PSBS_Biak_crest.jpg/500px-PSBS_Biak_crest.jpg", // PSBS Biak (Indonésia)
  "psv eindhoven": "https://upload.wikimedia.org/wikipedia/pt/c/ca/PSV_Eindhoven_escudo.png", // PSV Eindhoven (Holanda)
  "puerto rico surf sc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Puerto_Rico_Surf_Soccer_Club_logo.svg/500px-Puerto_Rico_Surf_Soccer_Club_logo.svg.png", // Puerto Rico Surf SC (Porto Rico)
  "pérolas negras": "https://upload.wikimedia.org/wikipedia/pt/5/55/AFP%C3%A9rolasNegras.png", // Pérolas Negras (Brasil)
  "qarabağ": "https://upload.wikimedia.org/wikipedia/pt/0/01/Qaraba%C4%9F_Futbol_Klubu_logo.png", // Qarabağ (Azerbaijão)
  "queen's park": "https://upload.wikimedia.org/wikipedia/pt/8/83/Queens_Park_FC_logo.png", // Queen's Park (Escócia)
  "queens park rangers": "https://thumb.wikimedia.org/wikipedia/en/thumb/3/31/Queens_Park_Rangers_crest.svg/500px-Queens_Park_Rangers_crest.svg.png", // Queens Park Rangers (Granada)
  "quixadá": "https://upload.wikimedia.org/wikipedia/pt/d/d8/Quixada_logo.png", // Quixadá (Brasil)
  "rabotnički": "https://upload.wikimedia.org/wikipedia/en/9/90/KK_Rabotni%C4%8Dki_basketball_logo.png", // Rabotnički (Macedônia do Norte)
  "racing club": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Escudo_de_Racing_Club_%282014%29.svg/500px-Escudo_de_Racing_Club_%282014%29.svg.png", // Racing Club (Argentina)
  "racing club aruba": "https://upload.wikimedia.org/wikipedia/commons/0/0d/Sv-racing-club-aruba-logo-png_seeklogo-134351.png", // Racing Club Aruba (Aruba)
  "racing montevideo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Racing_Club_Escudo.png/500px-Racing_Club_Escudo.png", // Racing Montevideo (Uruguai)
  "racing santander": "https://upload.wikimedia.org/wikipedia/pt/c/ce/Racing_de_Santander_escudo.png", // Racing Santander (Espanha)
  "racing union luxembourg": "https://upload.wikimedia.org/wikipedia/pt/b/b4/Racing_FC_Union_Luxembourg.PNG", // Racing Union Luxembourg (Luxemburgo)
  "radnik bijeljina": "https://upload.wikimedia.org/wikipedia/pt/7/7e/FK_Radnik_Bijeljina_logo.PNG", // Radnik Bijeljina (Bósnia)
  "radomiak radom": "https://upload.wikimedia.org/wikipedia/commons/9/9a/Radomiak_Radom_Logo.gif", // Radomiak Radom (Polônia)
  "raków częstochowa": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Rks_rakow_crest_ai.svg/500px-Rks_rakow_crest_ai.svg.png", // Raków Częstochowa (Polônia)
  "rangers": "https://upload.wikimedia.org/wikipedia/pt/6/6c/Rangers_FC_logo.svg.png", // Rangers (Escócia)
  "rapid wien": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/SK_Rapid_Wien_Logo.svg/500px-SK_Rapid_Wien_Logo.svg.png", // Rapid Wien (Áustria)
  "rb leipzig": "https://thumb.wikimedia.org/wikipedia/pt/thumb/6/65/RB_Leipzig_2020_Logo.png/500px-RB_Leipzig_2020_Logo.png", // RB Leipzig (Alemanha)
  "real clube": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/RealBras%C3%ADliaFC.svg/500px-RealBras%C3%ADliaFC.svg.png", // Real Clube (Brasil)
  "real estelí": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Escudo_del_Real_Estel%C3%AD.png/500px-Escudo_del_Real_Estel%C3%AD.png", // Real Estelí (Nicarágua)
  "real madrid": "https://upload.wikimedia.org/wikipedia/pt/9/98/Real_Madrid.png", // Real Madrid (Espanha)
  "real potosí": "https://upload.wikimedia.org/wikipedia/pt/2/2d/Real_Potosi.png", // Real Potosí (Bolívia)
  "real sociedad": "https://upload.wikimedia.org/wikipedia/pt/c/c2/Real_Sociedad_de_Futbol.png", // Real Sociedad (Espanha)
  "real tomayapo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Escudo_del_club_deportivo_y_cultural_real_tomayapo.png/500px-Escudo_del_club_deportivo_y_cultural_real_tomayapo.png", // Real Tomayapo (Bolívia)
  "real tramandaí": "https://upload.wikimedia.org/wikipedia/pt/9/9f/RealSCCap%C3%A3oDaCanoa.png", // Real Tramandaí (Brasil)
  "real valladolid": "https://upload.wikimedia.org/wikipedia/pt/5/5d/Real_Valladolid_CF.png", // Real Valladolid (Espanha)
  "real zaragoza": "https://upload.wikimedia.org/wikipedia/pt/9/9e/Real_Zaragoza_logo.png", // Real Zaragoza (Espanha)
  "recoleta": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Recoleta_Football_Club_logo_Paraguay_official_crest.png/500px-Recoleta_Football_Club_logo_Paraguay_official_crest.png", // Recoleta (Paraguai)
  "red star bangui": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Red_Star_Bangui_Logo.svg/500px-Red_Star_Bangui_Logo.svg.png", // Red Star Bangui (República Centro-Africana)
  "red star belgrade": "https://thumb.wikimedia.org/wikipedia/en/thumb/c/c2/Red_Star_Belgrade_crest.svg/500px-Red_Star_Belgrade_crest.svg.png", // Red Star Belgrade (Sérvia)
  "redenção": "https://upload.wikimedia.org/wikipedia/pt/c/c5/Reden%C3%A7%C3%A3oFC.png", // Redenção (Brasil)
  "redonda fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Volta_Redonda_Futebol_Clube_logo.svg/500px-Volta_Redonda_Futebol_Clube_logo.svg.png", // Redonda FC (Angola)
  "reims": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Stade_de_Reims_logo.svg/500px-Stade_de_Reims_logo.svg.png", // Reims (França)
  "remo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Clube_do_Remo.svg/500px-Clube_do_Remo.svg.png", // Remo (Brasil)
  "resende": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Resende_FC_logo.png/500px-Resende_FC_logo.png", // Resende (Brasil)
  "retrô": "https://upload.wikimedia.org/wikipedia/pt/4/4b/Retr%C3%B4_FC_Brasil-PE_%28BRA%29.png", // Retrô (Brasil)
  "rio ave": "https://upload.wikimedia.org/wikipedia/pt/f/f5/Logo_Rio_Ave.png", // Rio Ave (Portugal)
  "rio branco": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Rio-branco-futebol-clube-de-venda-nova-es.png/500px-Rio-branco-futebol-clube-de-venda-nova-es.png", // Rio Branco (Brasil)
  "rio branco-ac": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Logo_Rio_Branco.svg/500px-Logo_Rio_Branco.svg.png", // Rio Branco-AC (Brasil)
  "rio branco-pr": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/EscudoRioBrancoSC.png/500px-EscudoRioBrancoSC.png", // Rio Branco-PR (Brasil)
  "rio claro": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Rio_Claro_Futebol_Clube.svg/500px-Rio_Claro_Futebol_Clube.svg.png", // Rio Claro (Brasil)
  "rio grande": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Am%C3%A9rica_Futebol_Clube_%28Natal%2C_Rio_Grande_do_Norte%29_logo.svg/500px-Am%C3%A9rica_Futebol_Clube_%28Natal%2C_Rio_Grande_do_Norte%29_logo.svg.png", // Rio Grande (Brasil)
  "rio preto": "https://upload.wikimedia.org/wikipedia/pt/4/4f/Rio_Preto_EC.png", // Rio Preto (Brasil)
  "rio verde": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/ESPORTE_CLUBE_RIO_VERDE.png/500px-ESPORTE_CLUBE_RIO_VERDE.png", // Rio Verde (Brasil)
  "riograndense": "https://upload.wikimedia.org/wikipedia/pt/d/dc/RiograndenseSM.png", // Riograndense (Brasil)
  "rioverdense": "https://upload.wikimedia.org/wikipedia/pt/2/2b/Atl%C3%A9ticoCRioverdense.png", // Rioverdense (Brasil)
  "riteriai": "https://upload.wikimedia.org/wikipedia/pt/c/c2/FK_Riteriai_logo.png", // Riteriai (Lituânia)
  "river plate": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Club_Atl%C3%A9tico_River_Plate_logo.svg/500px-Club_Atl%C3%A9tico_River_Plate_logo.svg.png", // River Plate (Argentina)
  "rkc waalwijk": "https://upload.wikimedia.org/wikipedia/pt/c/cc/RKC_Waalwijk_logo.jpg", // RKC Waalwijk (Holanda)
  "rodez": "https://upload.wikimedia.org/wikipedia/pt/1/1e/RodezAF.png", // Rodez (França)
  "roma": "https://thumb.wikimedia.org/wikipedia/pt/thumb/f/f7/AS_Roma_logo_%282017%29.svg/500px-AS_Roma_logo_%282017%29.svg.png", // Roma (Itália)
  "rosario central": "https://upload.wikimedia.org/wikipedia/pt/e/ec/Club_Atl%C3%A9tico_Ros%C3%A1rio_Central.png", // Rosario Central (Argentina)
  "rosenborg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/40/Rosenborg_logo_RGB.svg/500px-Rosenborg_logo_RGB.svg.png", // Rosenborg (Noruega)
  "rostov": "https://upload.wikimedia.org/wikipedia/pt/3/38/Rostov.png", // Rostov (Rússia)
  "royal": "https://thumb.wikimedia.org/wikipedia/pt/thumb/c/c1/Royal_Rumble_logo_%282022%29.png/500px-Royal_Rumble_logo_%282022%29.png", // Royal (Brasil)
  "royal thimphu college": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Royal_Thimphu_College_logo.svg/500px-Royal_Thimphu_College_logo.svg.png", // Royal Thimphu College (Butão)
  "rubin kazan": "https://upload.wikimedia.org/wikipedia/pt/1/19/LogoRubin2016.png", // Rubin Kazan (Rússia)
  "rubio ñu": "https://upload.wikimedia.org/wikipedia/commons/a/a5/Escudo_Actual_del_Club_Rubio_%C3%91u_2026.png", // Rubio Ñu (Paraguai)
  "rukh lviv": "https://upload.wikimedia.org/wikipedia/commons/7/73/Rukh_Lviv_logo_2019.png", // Rukh Lviv (Ucrânia)
  "rustavi": "https://upload.wikimedia.org/wikipedia/commons/f/f8/Rustavi_2_logo.png", // Rustavi (Geórgia)
  "rànger's": "https://upload.wikimedia.org/wikipedia/pt/f/f8/Futbol_Club_Ranger%27s.gif", // Rànger's (Andorra)
  "sabah": "https://upload.wikimedia.org/wikipedia/pt/d/d2/Sabah_FC.png", // Sabah (Azerbaijão)
  "sagesse": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/Sagesse_SC_New_Logo.png/500px-Sagesse_SC_New_Logo.png", // Sagesse (Líbano)
  "saint-étienne": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Logo_AS_Saint-%C3%89tienne.svg/500px-Logo_AS_Saint-%C3%89tienne.svg.png", // Saint-Étienne (França)
  "sakaryaspor": "https://upload.wikimedia.org/wikipedia/pt/3/34/Sakaryaspor_Logosu.png", // Sakaryaspor (Turquia)
  "samas": "https://upload.wikimedia.org/wikipedia/pt/f/f0/SamasSC.png", // Samas (Brasil)
  "sampaio corrêa": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Sampaio_Correa_Futebol_Clube_logo.svg/500px-Sampaio_Correa_Futebol_Clube_logo.svg.png", // Sampaio Corrêa (Brasil)
  "samsunspor": "https://upload.wikimedia.org/wikipedia/pt/d/dc/Samsunspor_logo_2.png", // Samsunspor (Turquia)
  "san francisco fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/San_Francisco_49ers_logo.svg/500px-San_Francisco_49ers_logo.svg.png", // San Francisco FC (Panamá)
  "san lorenzo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/Escudo_San_Lorenzo_2026.svg/500px-Escudo_San_Lorenzo_2026.svg.png", // San Lorenzo (Argentina)
  "sandefjord": "https://upload.wikimedia.org/wikipedia/commons/c/c6/Sandefjord_Ballklubb_logo.png", // Sandefjord (Noruega)
  "santa catarina": "https://upload.wikimedia.org/wikipedia/pt/3/3e/Santa_Catarina_Clube_logo.png", // Santa Catarina (Brasil)
  "santa clara": "https://upload.wikimedia.org/wikipedia/pt/b/bc/Logo_Santa_Clara.png", // Santa Clara (Portugal)
  "santa cruz": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Santa_Cruz_Futebol_Clube_logo.svg/500px-Santa_Cruz_Futebol_Clube_logo.svg.png", // Santa Cruz (Brasil)
  "santa cruz-rs": "https://upload.wikimedia.org/wikipedia/pt/6/69/FC-Santa-CruzRS.png", // Santa Cruz-RS (Brasil)
  "santa fe": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Independiente_Santa_Fe_logo.svg/500px-Independiente_Santa_Fe_logo.svg.png", // Santa Fe (Colômbia)
  "santa rosa": "https://upload.wikimedia.org/wikipedia/pt/1/19/SantaRosaEC.png", // Santa Rosa (Brasil)
  "santarritense": "https://upload.wikimedia.org/wikipedia/pt/0/01/SantarritenseFC.png", // Santarritense (Brasil)
  "santo andré": "https://upload.wikimedia.org/wikipedia/pt/5/50/Santo_Andre_escudo.png", // Santo André (Brasil)
  "santos": "https://upload.wikimedia.org/wikipedia/commons/0/0e/Santos_Futebol_Clube_logo_%28with_stars_and_crown%29.png", // Santos (Brasil)
  "saprissa": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Escudo_Saprissa_2012.svg/500px-Escudo_Saprissa_2012.svg.png", // Saprissa (Costa Rica)
  "sarajevo": "https://upload.wikimedia.org/wikipedia/pt/c/c8/FK_Sarajevo_logo.png", // Sarajevo (Bósnia)
  "sarmiento": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/Escudo_del_Club_Atl%C3%A9tico_Sarmiento_de_Jun%C3%ADn.svg/500px-Escudo_del_Club_Atl%C3%A9tico_Sarmiento_de_Jun%C3%ADn.svg.png", // Sarmiento (Argentina)
  "schalke 04": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/FC_Schalke_04_Logo.svg/500px-FC_Schalke_04_Logo.svg.png", // Schalke 04 (Alemanha)
  "seraing": "https://upload.wikimedia.org/wikipedia/pt/f/f5/RFC_Seraing.png", // Seraing (Bélgica)
  "sergipe": "https://upload.wikimedia.org/wikipedia/pt/2/20/CSSergipe.png", // Sergipe (Brasil)
  "serrano": "https://upload.wikimedia.org/wikipedia/pt/9/9d/SerranoFCPE.png", // Serrano (Brasil)
  "sertãozinho": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Sert%C3%A3ozinho_Futebol_Clube.svg/500px-Sert%C3%A3ozinho_Futebol_Clube.svg.png", // Sertãozinho (Brasil)
  "servette": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Servette_FC.svg/500px-Servette_FC.svg.png", // Servette (Suíça)
  "sevilla": "https://upload.wikimedia.org/wikipedia/pt/c/cd/Sevilla_cf.png", // Sevilla (Espanha)
  "shakhtar donetsk": "https://thumb.wikimedia.org/wikipedia/en/thumb/a/a1/FC_Shakhtar_Donetsk.svg/500px-FC_Shakhtar_Donetsk.svg.png", // Shakhtar Donetsk (Ucrânia)
  "shamrock rovers": "https://upload.wikimedia.org/wikipedia/pt/9/9d/Shamrock_Rovers_FC_logo.png", // Shamrock Rovers (Irlanda)
  "sharjah": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/Sharjah_Airport_logo.svg/500px-Sharjah_Airport_logo.svg.png", // Sharjah (Emirados Árabes Unidos)
  "sheffield united": "https://upload.wikimedia.org/wikipedia/pt/4/49/Sheffield_United_FC.png", // Sheffield United (Inglaterra)
  "sheffield wednesday": "https://upload.wikimedia.org/wikipedia/pt/5/5c/Sheffield_Wednesday_FC_logo.png", // Sheffield Wednesday (Inglaterra)
  "shkupi": "https://upload.wikimedia.org/wikipedia/pt/a/a2/FK_Shkupi_Logo.png", // Shkupi (Macedônia do Norte)
  "shkëndija": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/KF_Shk%C3%ABndija_Logo.svg/500px-KF_Shk%C3%ABndija_Logo.svg.png", // Shkëndija (Macedônia do Norte)
  "siderúrgica": "https://upload.wikimedia.org/wikipedia/pt/5/56/ECSider%C3%BArgica2021.png", // Siderúrgica (Brasil)
  "sigma olomouc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/SK_Sigma_Olomouc_logo.svg/500px-SK_Sigma_Olomouc_logo.svg.png", // Sigma Olomouc (República Tcheca)
  "silkeborg": "https://upload.wikimedia.org/wikipedia/pt/4/44/Silkeborg_IF_logo.png", // Silkeborg (Dinamarca)
  "sion": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/FC_Sion.svg/500px-FC_Sion.svg.png", // Sion (Suíça)
  "slavia prague": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/SK_Slavia_Praha_full_logo.svg/500px-SK_Slavia_Praha_full_logo.svg.png", // Slavia Prague (República Tcheca)
  "slavia sofia": "https://upload.wikimedia.org/wikipedia/pt/5/59/Slavia_new_logo_2015.png", // Slavia Sofia (Bulgária)
  "slovan bratislava": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/SK_Slovan_Bratislava_logo.svg/500px-SK_Slovan_Bratislava_logo.svg.png", // Slovan Bratislava (Eslováquia)
  "slovácko": "https://thumb.wikimedia.org/wikipedia/en/thumb/7/74/1._FC_Slov%C3%A1cko_logo.svg/500px-1._FC_Slov%C3%A1cko_logo.svg.png", // Slovácko (República Tcheca)
  "smouha": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/Smouha_club.png/500px-Smouha_club.png", // Smouha (Egito)
  "sochi": "https://thumb.wikimedia.org/wikipedia/en/thumb/c/c8/Sochi_Airport_Logo.png/500px-Sochi_Airport_Logo.png", // Sochi (Rússia)
  "southampton": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5f/Shield_of_the_University_of_Southampton.svg/500px-Shield_of_the_University_of_Southampton.svg.png", // Southampton (Inglaterra)
  "southern city": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Kansas_city_south_lines_logo.svg/500px-Kansas_city_south_lines_logo.svg.png", // Southern City (Butão)
  "sparta prague": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/AC-Sparta-LOGO2021.svg/500px-AC-Sparta-LOGO2021.svg.png", // Sparta Prague (República Tcheca)
  "spartak moscow": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/FC_Spartak_Moscow_Logotype.png/500px-FC_Spartak_Moscow_Logotype.png", // Spartak Moscow (Rússia)
  "spezia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Logo_of_Spezia_Calcio_%282025-%29.svg/500px-Logo_of_Spezia_Calcio_%282025-%29.svg.png", // Spezia (Itália)
  "sport belém": "https://upload.wikimedia.org/wikipedia/pt/1/11/SCBelem.png", // Sport Belém (Brasil)
  "sport boys": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Sport_Boys_Warnes_logo.png/500px-Sport_Boys_Warnes_logo.png", // Sport Boys (Peru)
  "sport club campo mourão": "https://upload.wikimedia.org/wikipedia/pt/e/e7/SCCampoMourao.png", // Sport Club Campo Mourão (Brasil)
  "sporting": "https://thumb.wikimedia.org/wikipedia/pt/thumb/9/97/Sporting_Clube_de_Portugal_logo_%282026%29.svg/500px-Sporting_Clube_de_Portugal_logo_%282026%29.svg.png", // Sporting (Portugal)
  "sporting club jacksonville": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Sporting_Club_Jacksonville_logo.svg/500px-Sporting_Club_Jacksonville_logo.svg.png", // Sporting Club Jacksonville (Estados Unidos)
  "sporting cristal": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Escudo_de_Sporting_Cristal_2025.svg/500px-Escudo_de_Sporting_Cristal_2025.svg.png", // Sporting Cristal (Peru)
  "sporting fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Sporting_Football_Club_2019.png/500px-Sporting_Football_Club_2019.png", // Sporting FC (Costa Rica)
  "sporting kansas city": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Sporting_Kansas_City_logo.svg/500px-Sporting_Kansas_City_logo.svg.png", // Sporting Kansas City (Estados Unidos/Canadá)
  "sportivo ameliano": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Sportivo_Ameliano_1936.png/500px-Sportivo_Ameliano_1936.png", // Sportivo Ameliano (Paraguai)
  "sportivo san lorenzo": "https://upload.wikimedia.org/wikipedia/commons/3/3d/Escudo_Sportivo_San_Lorenzo.png", // Sportivo San Lorenzo (Paraguai)
  "sportivo trinidense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Club_Sportivo_Trinidense.svg/500px-Club_Sportivo_Trinidense.svg.png", // Sportivo Trinidense (Paraguai)
  "ssa fc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/SSAFC.png/500px-SSAFC.png", // SSA FC (Brasil)
  "st johnstone": "https://upload.wikimedia.org/wikipedia/pt/f/f5/StJohnstoneFC_crest_new.png", // St Johnstone (Escócia)
  "st peter's fc": "https://upload.wikimedia.org/wikipedia/commons/4/41/Bir%C5%BCebbu%C4%A1a_St._Peter%27s_F.C._badge.png", // St Peter's FC (São Cristóvão e Nevis)
  "st. gallen": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/FC_St._Gallen_logo.svg/500px-FC_St._Gallen_logo.svg.png", // St. Gallen (Suíça)
  "st. john's": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/St_Johns_Uni_crest.svg/500px-St_Johns_Uni_crest.svg.png", // St. John's (Granada)
  "st. louis city sc": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/Logo_of_St._Louis_City_SC.svg/500px-Logo_of_St._Louis_City_SC.svg.png", // St. Louis City SC (Estados Unidos/Canadá)
  "st. pauli": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Fc_st_pauli_logo.svg/500px-Fc_st_pauli_logo.svg.png", // St. Pauli (Alemanha)
  "stade marocain": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Stade_MC_logo.png/500px-Stade_MC_logo.png", // Stade Marocain (Marrocos)
  "standard liège": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Standard_de_Li%C3%A8ge_%28ancien_logo%29.svg/500px-Standard_de_Li%C3%A8ge_%28ancien_logo%29.svg.png", // Standard Liège (Bélgica)
  "stellenbosch": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Stellenbosch_University_New_Logo.jpg/500px-Stellenbosch_University_New_Logo.jpg", // Stellenbosch (África do Sul)
  "stjarnan": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Stjarnan_Logo.png/500px-Stjarnan_Logo.png", // Stjarnan (Islândia)
  "stoke city": "https://upload.wikimedia.org/wikipedia/pt/a/a7/Stoke_City_FC.png", // Stoke City (Inglaterra)
  "strasbourg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/RCStrasbourg.png/500px-RCStrasbourg.png", // Strasbourg (França)
  "sturm graz": "https://thumb.wikimedia.org/wikipedia/en/thumb/9/91/SK_Sturm_Graz_logo.svg/500px-SK_Sturm_Graz_logo.svg.png", // Sturm Graz (Áustria)
  "sunderland": "https://upload.wikimedia.org/wikipedia/pt/0/01/Sunderland_AFC.png", // Sunderland (Inglaterra)
  "sv broki": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Svbrokilogo.png/500px-Svbrokilogo.png", // SV Broki (Suriname)
  "sv elversberg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/SV_Elversberg_Logo_2021.svg/500px-SV_Elversberg_Logo_2021.svg.png", // SV Elversberg (Alemanha)
  "swansea city": "https://upload.wikimedia.org/wikipedia/pt/1/16/Swansea_City_AFC_logo.png", // Swansea City (Inglaterra)
  "são bento": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Sao_Bento_Futebol_Clube-SC.png/500px-Sao_Bento_Futebol_Clube-SC.png", // São Bento (Brasil)
  "são bernardo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/S%C3%A3o_Bernardo_FC_2020_crest.png/500px-S%C3%A3o_Bernardo_FC_2020_crest.png", // São Bernardo (Brasil)
  "são francisco": "https://upload.wikimedia.org/wikipedia/pt/0/09/Escudo_do_S%C3%A3o_Francisco_do_Acre.png", // São Francisco (Brasil)
  "são gonçalo ec": "https://upload.wikimedia.org/wikipedia/pt/e/e1/Escudo_do_S._Gon%C3%A7alo_EC.png", // São Gonçalo EC (Brasil)
  "são joseense": "https://upload.wikimedia.org/wikipedia/commons/5/5d/S%C3%A3o_Joseense_2021_logo.png", // São Joseense (Brasil)
  "são josé-rs": "https://upload.wikimedia.org/wikipedia/commons/1/1f/Esporte_Clube_S%C3%A3o_Jos%C3%A9_logo.png", // São José-RS (Brasil)
  "são josé-sp": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/S%C3%A3o_Jos%C3%A9_Esporte_Clube.svg/500px-S%C3%A3o_Jos%C3%A9_Esporte_Clube.svg.png", // São José-SP (Brasil)
  "são luiz": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/S%C3%83O-LUIZ.png/500px-S%C3%83O-LUIZ.png", // São Luiz (Brasil)
  "são luís": "https://upload.wikimedia.org/wikipedia/pt/1/10/EscudoSaoLuisFC.png", // São Luís (Brasil)
  "são paulo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/S%C3%A3o_Paulo_Futebol_Clube_logo_%282022%29.svg/500px-S%C3%A3o_Paulo_Futebol_Clube_logo_%282022%29.svg.png", // São Paulo (Brasil)
  "são paulo-rg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Sport_Club_S%C3%A3o_Paulo.svg/500px-Sport_Club_S%C3%A3o_Paulo.svg.png", // São Paulo-RG (Brasil)
  "são raimundo-pa": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/S%C3%A3o_Raimundo-AM_2017.png/500px-S%C3%A3o_Raimundo-AM_2017.png", // São Raimundo-PA (Brasil)
  "südtirol": "https://upload.wikimedia.org/wikipedia/pt/8/8d/FC_S%C3%BCdtirol.png", // Südtirol (Itália)
  "sūduva": "https://upload.wikimedia.org/wikipedia/pt/1/17/FK_Suduva.png", // Sūduva (Lituânia)
  "talleres": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Escudo_Talleres_2015.svg/500px-Escudo_Talleres_2015.svg.png", // Talleres (Argentina)
  "tammeka tartu": "https://upload.wikimedia.org/wikipedia/pt/1/1b/JK_Tammeka_crest.png", // Tammeka Tartu (Estônia)
  "tampa bay rowdies": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Tampa_Bay_Rowdies_logo_%28with_Tampa_Bay%2C_two_gold_stars%29.svg/500px-Tampa_Bay_Rowdies_logo_%28with_Tampa_Bay%2C_two_gold_stars%29.svg.png", // Tampa Bay Rowdies (Estados Unidos)
  "taubaté": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Escudo_do_Esporte_Clube_Taubat%C3%A9.svg/500px-Escudo_do_Esporte_Clube_Taubat%C3%A9.svg.png", // Taubaté (Brasil)
  "teplice": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/FK_Teplice_logo.svg/500px-FK_Teplice_logo.svg.png", // Teplice (República Tcheca)
  "teuta": "https://upload.wikimedia.org/wikipedia/pt/f/f3/Teuta_Durr%C3%ABs_Club.png", // Teuta (Albânia)
  "the new saints": "https://upload.wikimedia.org/wikipedia/pt/5/5a/The_New_Saints_Football_Club.png", // The New Saints (País de Gales)
  "the strongest": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Club_the_strongest_escudo_transparent_background_png_700px.png/500px-Club_the_strongest_escudo_transparent_background_png_700px.png", // The Strongest (Bolívia)
  "thun": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/FC_Thun_Logo_2011.svg/500px-FC_Thun_Logo_2011.svg.png", // Thun (Suíça)
  "tianguá": "https://upload.wikimedia.org/wikipedia/pt/a/ab/TianguaEC.png", // Tianguá (Brasil)
  "tigre": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Escudo_del_Club_Atl%C3%A9tico_Tigre_-_2019.svg/500px-Escudo_del_Club_Atl%C3%A9tico_Tigre_-_2019.svg.png", // Tigre (Argentina)
  "tigres uanl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Autenticos_Tigres_2019.png/500px-Autenticos_Tigres_2019.png", // Tigres UANL (México)
  "tochigi city": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Tochigi_City_FC_Logo.svg/500px-Tochigi_City_FC_Logo.svg.png", // Tochigi City (Japão)
  "toledo": "https://upload.wikimedia.org/wikipedia/commons/d/de/ToledoEC2026.png", // Toledo (Brasil)
  "toluca": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Club_Toluca_Logo.svg/500px-Club_Toluca_Logo.svg.png", // Toluca (México)
  "tombense": "https://upload.wikimedia.org/wikipedia/pt/8/85/TombenseFC.png", // Tombense (Brasil)
  "tondela": "https://upload.wikimedia.org/wikipedia/pt/0/00/C.D._Tondela.png", // Tondela (Portugal)
  "torino": "https://upload.wikimedia.org/wikipedia/pt/2/2e/Torino_FC_logo.png", // Torino (Itália)
  "torreense": "https://upload.wikimedia.org/wikipedia/pt/2/28/SCU_Torreense.png", // Torreense (Portugal)
  "tottenham hotspur": "https://upload.wikimedia.org/wikipedia/pt/6/6d/Tottenham_Hotspur.png", // Tottenham Hotspur (Inglaterra)
  "toulouse": "https://upload.wikimedia.org/wikipedia/pt/8/8b/Toulouse_FC.png", // Toulouse (França)
  "tre fiori": "https://upload.wikimedia.org/wikipedia/pt/6/6e/SP_Tre_Fiori.png", // Tre Fiori (San Marino)
  "tre penne": "https://upload.wikimedia.org/wikipedia/pt/2/2c/SP_Tre_Penne_logo.png", // Tre Penne (San Marino)
  "trenčín": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/FK_AS_Tren%C4%8D%C3%ADn_logo.svg/500px-FK_AS_Tren%C4%8D%C3%ADn_logo.svg.png", // Trenčín (Eslováquia)
  "treze": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Treze_Futebol_Clube_logo.svg/500px-Treze_Futebol_Clube_logo.svg.png", // Treze (Brasil)
  "trindade": "https://upload.wikimedia.org/wikipedia/pt/0/05/TrindadeAtl%C3%A9ticoClube.png", // Trindade (Brasil)
  "troyes": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/ESTAC_Troyes_Logo.svg/500px-ESTAC_Troyes_Logo.svg.png", // Troyes (França)
  "trujillanos": "https://upload.wikimedia.org/wikipedia/commons/c/c2/Trujillanos_F.C.png", // Trujillanos (Venezuela)
  "tupy de jussara": "https://upload.wikimedia.org/wikipedia/pt/8/8b/TupyJussara.png", // Tupy de Jussara (Brasil)
  "twente": "https://upload.wikimedia.org/wikipedia/pt/0/02/FC_Twente.png", // Twente (Holanda)
  "uberaba": "https://upload.wikimedia.org/wikipedia/pt/a/a7/Uberaba_SC.png", // Uberaba (Brasil)
  "uberlândia": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Uberl%C3%A2ndia_Esporte_Clube_logo.svg/500px-Uberl%C3%A2ndia_Esporte_Clube_logo.svg.png", // Uberlândia (Brasil)
  "ue santa coloma": "https://upload.wikimedia.org/wikipedia/pt/f/f6/UESantaColomacrest.png", // UE Santa Coloma (Andorra)
  "umm salal": "https://thumb.wikimedia.org/wikipedia/en/thumb/0/04/Umm_Salal_SC_logo.svg/500px-Umm_Salal_SC_logo.svg.png", // Umm Salal (Catar)
  "union berlin": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/1._FC_Union_Berlin_Logo.svg/500px-1._FC_Union_Berlin_Logo.svg.png", // Union Berlin (Alemanha)
  "universidad católica": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Escudo_Club_Deportivo_Universidad_Cat%C3%B3lica.svg/500px-Escudo_Club_Deportivo_Universidad_Cat%C3%B3lica.svg.png", // Universidad Católica (Equador)
  "universidad central (ucv)": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Logo_Universidad_Central_de_Venezuela.svg/500px-Logo_Universidad_Central_de_Venezuela.svg.png", // Universidad Central (UCV) (Venezuela)
  "universidad de chile": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Emblema_del_Club_Universidad_de_Chile.png/500px-Emblema_del_Club_Universidad_de_Chile.png", // Universidad de Chile (Chile)
  "universidad de concepción": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Escudo_de_la_Universidad_de_Concepci%C3%B3n.svg/500px-Escudo_de_la_Universidad_de_Concepci%C3%B3n.svg.png", // Universidad de Concepción (Chile)
  "universitario": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Logo_oficial_de_Universitario.svg/500px-Logo_oficial_de_Universitario.svg.png", // Universitario (Peru)
  "universitario de vinto": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/U_de_Vinto.png/500px-U_de_Vinto.png", // Universitario de Vinto (Bolívia)
  "university of macau": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/University_of_Macau_logo.svg/500px-University_of_Macau_logo.svg.png", // University of Macau (Macau)
  "união barbarense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Uniao_Barbarense_FC.png/500px-Uniao_Barbarense_FC.png", // União Barbarense (Brasil)
  "união frederiquense": "https://upload.wikimedia.org/wikipedia/pt/e/ec/Uni%C3%A3o_Frederiquense_de_Futebol.png", // União Frederiquense (Brasil)
  "união paraense": "https://upload.wikimedia.org/wikipedia/pt/b/b2/Uni%C3%A3oParaensefc.png", // União Paraense (Brasil)
  "união suzano": "https://upload.wikimedia.org/wikipedia/pt/9/91/Uni%C3%A3o_Suzano_Atl%C3%A9tico_Clube_logo.png", // União Suzano (Brasil)
  "união são joão": "https://upload.wikimedia.org/wikipedia/pt/8/83/Uni%C3%A3o_S%C3%A3o_Jo%C3%A3o.png", // União São João (Brasil)
  "unión": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Escudo_club_Atl%C3%A9tico_Uni%C3%B3n_de_santa_fe.svg/500px-Escudo_club_Atl%C3%A9tico_Uni%C3%B3n_de_santa_fe.svg.png", // Unión (Argentina)
  "unión la calera": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Escudo_Union_La_Calera.png/500px-Escudo_Union_La_Calera.png", // Unión La Calera (Chile)
  "us gendarmerie nationale": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/Gendarmerie_nationale_logo.svg/500px-Gendarmerie_nationale_logo.svg.png", // US Gendarmerie Nationale (Níger)
  "uta arad": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/UTA_Arad_logo.svg/500px-UTA_Arad_logo.svg.png", // UTA Arad (Romênia)
  "valencia": "https://upload.wikimedia.org/wikipedia/pt/6/66/Valencia_Cf_Logo_original.png", // Valencia (Espanha)
  "valeriodoce": "https://upload.wikimedia.org/wikipedia/pt/5/57/ValeriodoceEC.png", // Valeriodoce (Brasil)
  "valletta": "https://upload.wikimedia.org/wikipedia/pt/c/c9/Valletta_F.C._logo.png", // Valletta (Malta)
  "van": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/Vans_%28brand%29_logo.svg/500px-Vans_%28brand%29_logo.svg.png", // Van (Armênia)
  "vasco": "https://thumb.wikimedia.org/wikipedia/pt/thumb/8/8b/EscudoDoVascoDaGama.svg/500px-EscudoDoVascoDaGama.svg.png", // Vasco (Brasil)
  "velež mostar": "https://upload.wikimedia.org/wikipedia/pt/3/35/FK_Velez_Mostar_logo.png", // Velež Mostar (Bósnia)
  "velo clube": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Escudo_Oficial_da_Associa%C3%A7%C3%A3o_Esportiva_Velo_Clube_Rioclarense.svg/500px-Escudo_Oficial_da_Associa%C3%A7%C3%A3o_Esportiva_Velo_Clube_Rioclarense.svg.png", // Velo Clube (Brasil)
  "vfb stuttgart": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/VfB_Stuttgart_1893_Logo.svg/500px-VfB_Stuttgart_1893_Logo.svg.png", // VfB Stuttgart (Alemanha)
  "vfl bochum": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/VfL_Bochum_logo.svg/500px-VfL_Bochum_logo.svg.png", // VfL Bochum (Alemanha)
  "victoria rosport": "https://upload.wikimedia.org/wikipedia/pt/d/d0/FC_Victoria_Rosport.png", // Victoria Rosport (Luxemburgo)
  "viking": "https://thumb.wikimedia.org/wikipedia/pt/thumb/1/13/Viking_FK_Logo.png/500px-Viking_FK_Logo.png", // Viking (Noruega)
  "viktoria plzeň": "https://upload.wikimedia.org/wikipedia/pt/c/c3/Viktoria_Plzen_logo.png", // Viktoria Plzeň (República Tcheca)
  "vila nova": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Vila_Nova_Logo_Oficial.svg/500px-Vila_Nova_Logo_Oficial.svg.png", // Vila Nova (Brasil)
  "vila real": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/VILA_REAL_FUTEBOL_CLUBE_%28SOBRAL%29.png/500px-VILA_REAL_FUTEBOL_CLUBE_%28SOBRAL%29.png", // Vila Real (Brasil)
  "vila rica": "https://upload.wikimedia.org/wikipedia/pt/3/36/CAVilaRica.png", // Vila Rica (Brasil)
  "villa nova": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Villa_Nova_AC_%28Estr%29_-_MG.svg/500px-Villa_Nova_AC_%28Estr%29_-_MG.svg.png", // Villa Nova (Brasil)
  "villarreal": "https://thumb.wikimedia.org/wikipedia/pt/thumb/7/70/Villarreal_CF_logo.svg/500px-Villarreal_CF_logo.svg.png", // Villarreal (Espanha)
  "virtus": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/LR_Vicenza_Virtus_%28logo%29.svg/500px-LR_Vicenza_Virtus_%28logo%29.svg.png", // Virtus (San Marino)
  "vissel kobe": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Vissel_Kobe_logo.svg/500px-Vissel_Kobe_logo.svg.png", // Vissel Kobe (Japão)
  "vitória": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Esporte_Clube_Vit%C3%B3ria_%282024%29.svg/500px-Esporte_Clube_Vit%C3%B3ria_%282024%29.svg.png", // Vitória (Brasil)
  "vitória guimarães": "https://upload.wikimedia.org/wikipedia/pt/b/b3/VitoriaGuimaraes.png", // Vitória Guimarães (Portugal)
  "vllaznia": "https://upload.wikimedia.org/wikipedia/pt/3/30/KS_Vllaznia_Shkod%C3%ABr_logo.png", // Vllaznia (Albânia)
  "vojvodina": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/26/Logo_FK_Vojvodina.svg/500px-Logo_FK_Vojvodina.svg.png", // Vojvodina (Sérvia)
  "volcan club de moroni": "https://upload.wikimedia.org/wikipedia/commons/f/fb/Volcan_club_de_moroni.png", // Volcan Club de Moroni (Comores)
  "volendam": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/FC_Volendam_logo.svg/500px-FC_Volendam_logo.svg.png", // Volendam (Holanda)
  "volta redonda": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Volta_Redonda_Futebol_Clube.svg/500px-Volta_Redonda_Futebol_Clube.svg.png", // Volta Redonda (Brasil)
  "votuporanguense": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/Clube_Atl%C3%A9tico_Votuporanguense.svg/500px-Clube_Atl%C3%A9tico_Votuporanguense.svg.png", // Votuporanguense (Brasil)
  "västerås sk": "https://upload.wikimedia.org/wikipedia/pt/2/23/Vasteras_SK_logo.png", // Västerås SK (Suécia)
  "vålerenga": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/V%C3%A5lerenga_Oslo_logo.svg/500px-V%C3%A5lerenga_Oslo_logo.svg.png", // Vålerenga (Noruega)
  "vélez sarsfield": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Escudo_del_Club_Atl%C3%A9tico_V%C3%A9lez_Sarsfield.svg/500px-Escudo_del_Club_Atl%C3%A9tico_V%C3%A9lez_Sarsfield.svg.png", // Vélez Sarsfield (Argentina)
  "vênus": "https://upload.wikimedia.org/wikipedia/pt/2/2f/VenusAC.png", // Vênus (Brasil)
  "víkingur gøta": "https://upload.wikimedia.org/wikipedia/pt/8/84/Vikingur_Logo.png", // Víkingur Gøta (Ilhas Faroe)
  "watford": "https://upload.wikimedia.org/wikipedia/pt/0/00/Watford_FC_Logo.png", // Watford (Inglaterra)
  "werder bremen": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/SV-Werder-Bremen-Logo.svg/500px-SV-Werder-Bremen-Logo.svg.png", // Werder Bremen (Alemanha)
  "west bromwich albion": "https://upload.wikimedia.org/wikipedia/pt/b/b1/West_Bromwich_Albion.png", // West Bromwich Albion (Inglaterra)
  "west ham united": "https://upload.wikimedia.org/wikipedia/pt/1/1d/West_Ham_United_FC_logo.png", // West Ham United (Inglaterra)
  "western sydney wanderers": "https://thumb.wikimedia.org/wikipedia/en/thumb/6/6c/Western_Sydney_Wanderers_Football_Club_logo.svg/500px-Western_Sydney_Wanderers_Football_Club_logo.svg.png", // Western Sydney Wanderers (Austrália)
  "wolfsberger ac": "https://upload.wikimedia.org/wikipedia/pt/1/1b/Wolfsberger_AC_logo.png", // Wolfsberger AC (Áustria)
  "wolfsburg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/VfL_Wolfsburg_logo_2026.svg/500px-VfL_Wolfsburg_logo_2026.svg.png", // Wolfsburg (Alemanha)
  "wolverhampton wanderers": "https://thumb.wikimedia.org/wikipedia/en/thumb/c/c9/Wolverhampton_Wanderers_FC_crest.svg/500px-Wolverhampton_Wanderers_FC_crest.svg.png", // Wolverhampton Wanderers (Inglaterra)
  "wrexham": "https://upload.wikimedia.org/wikipedia/pt/7/72/Wrexham_FC_Logo.png", // Wrexham (Inglaterra)
  "wsg tirol": "https://upload.wikimedia.org/wikipedia/pt/1/1c/WSG_Swarovski_Tirol_logo.png", // WSG Tirol (Áustria)
  "xv de jaú": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/XV_de_Ja%C3%BA.svg/500px-XV_de_Ja%C3%BA.svg.png", // XV de Jaú (Brasil)
  "xv de piracicaba": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Esporte_Clube_XV_de_Novembro_de_Piracicaba_logo.svg/500px-Esporte_Clube_XV_de_Novembro_de_Piracicaba_logo.svg.png", // XV de Piracicaba (Brasil)
  "young african": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Logo_-_Young_African_Leaders_Initiative.JPG/500px-Logo_-_Young_African_Leaders_Initiative.JPG", // Young African (Namíbia)
  "ypiranga": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Ypiranga_Futebol_Clube.png/500px-Ypiranga_Futebol_Clube.png", // Ypiranga (Brasil)
  "zagłębie lubin": "https://upload.wikimedia.org/wikipedia/pt/b/b2/Zag%C5%82%C4%99bie_Lubin_crest.png", // Zagłębie Lubin (Polônia)
  "zed": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Zed_Editor_Logo.png/500px-Zed_Editor_Logo.png", // ZED (Egito)
  "zenit saint petersburg": "https://thumb.wikimedia.org/wikipedia/en/thumb/2/2f/BC_Zenit_Saint_Petersburg_logo.svg/500px-BC_Zenit_Saint_Petersburg_logo.svg.png", // Zenit Saint Petersburg (Rússia)
  "zhetysu": "https://upload.wikimedia.org/wikipedia/pt/4/44/Zhetysu_Taldykorgan.png", // Zhetysu (Cazaquistão)
  "zira": "https://upload.wikimedia.org/wikipedia/pt/f/f0/Zira_FK_logo.png", // Zira (Azerbaijão)
  "zlín": "https://upload.wikimedia.org/wikipedia/pt/3/34/FC_Fastav_Zl%C3%ADn_logo.png", // Zlín (República Tcheca)
  "zorya luhansk": "https://upload.wikimedia.org/wikipedia/pt/1/18/FC_Zorya_Luhansk.png", // Zorya Luhansk (Ucrânia)
  "zrinjski mostar": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Logo_of_HKK_Zrinjski_Mostar.png/500px-Logo_of_HKK_Zrinjski_Mostar.png", // Zrinjski Mostar (Bósnia)
  "zulte waregem": "https://upload.wikimedia.org/wikipedia/pt/c/cf/Zulte-Waregem_Logo.png", // Zulte Waregem (Bélgica)
  "zürich": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/FC_Zurich_Logo_2022.svg/500px-FC_Zurich_Logo_2022.svg.png", // Zürich (Suíça)
  "água santa": "https://upload.wikimedia.org/wikipedia/pt/b/b8/Ecaguasanta.png", // Água Santa (Brasil)
  "águia de marabá": "https://upload.wikimedia.org/wikipedia/pt/3/3d/%C3%81guia_de_Marab%C3%A1.png", // Águia de Marabá (Brasil)
  "ía akranes": "https://upload.wikimedia.org/wikipedia/pt/1/17/AkranessLogo.png", // ÍA Akranes (Islândia)
  "ñublense": "https://upload.wikimedia.org/wikipedia/commons/9/9f/%C3%91ublense.png", // Ñublense (Chile)
  "örgryte": "https://thumb.wikimedia.org/wikipedia/en/thumb/9/9a/Orgryte_IS_logo.svg/500px-Orgryte_IS_logo.svg.png", // Örgryte (Suécia)
  "újpest": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/%C3%9Ajpest_FC_league_performance.svg/500px-%C3%9Ajpest_FC_league_performance.svg.png", // Újpest (Hungria)
  "ümraniyespor": "https://upload.wikimedia.org/wikipedia/pt/d/da/%C3%9Cmraniyespor-logo.png", // Ümraniyespor (Turquia)
  "čukarički": "https://thumb.wikimedia.org/wikipedia/en/thumb/d/d8/FK_Cukaricki_logo.svg/500px-FK_Cukaricki_logo.svg.png", // Čukarički (Sérvia)
  "žalgiris vilnius": "https://upload.wikimedia.org/wikipedia/pt/7/7f/FK_%C5%BDalgiris_logo.png", // Žalgiris Vilnius (Lituânia)
  "žilina": "https://upload.wikimedia.org/wikipedia/pt/e/e5/MSK_Zilina_logo.png", // Žilina (Eslováquia)
}

export const LEMAS_CLUBE: Record<string, string> = {
  'palmeiras': 'Avanti, Palestra!',
  'flamengo': 'Uma vez Flamengo, sempre Flamengo!',
  'corinthians': 'Vai, Corinthians!',
  'são paulo': 'Vamos, São Paulo!',
  'santos': 'O Peixe é o time da virada!',
  'grêmio': 'Imortal Tricolor!',
  'internacional': 'Clube do Povo!',
  'fortaleza': 'Leão do Pici!',
  'fluminense': 'Time de Guerreiros!',
  'botafogo': 'Fogão, estrela solitária!',
  'vasco': 'O sentimento não para!',
  'cruzeiro': 'La Bestia Negra!',
  'atlético-mg': 'Galo forte e vingador!',
  'bahia': 'Esquadrão de Aço!',
  'bragantino': 'Massa Bruta!',
  'mirassol': 'Leão da Alta Araraquarense!',
  'vitória': 'Leão da Barra!',
  'ceará': 'Vozão!',
  'sport': 'Leão da Ilha!',
  'juventude': 'Papo da Serra!',
  'athletico-pr': 'Furacão!',
  'chapecoense': 'Verdão do Oeste!',
  'coritiba': 'Coxa Branca!',
  'goiás': 'Verdão!',
  'paysandu': 'Papão da Curuzu!',
  'remo': 'Leão Azul!',
  'avaí': 'Leão da Ilha!',
  'guarani': 'Bugre!',
  'ponte preta': 'Macaca!',
  'náutico': 'Timbu!',
  'figueirense': 'Furacão do Estreito!',
  'santa cruz': 'Cobra Coral!',
  'portuguesa': 'Lusa!',
  'bangu': 'Alvirrubro de Moça Bonita!',
  'campinense': 'Raposa!',
  'treze': 'Galo da Borborema!',
  'sampaio corrêa': 'Bolívia Querida!',
  'joinville': 'JEC!',
  'londrina': 'Tubarão!',
  'operário-pr': 'Fantasma!',
  'criciúma': 'Tigre!',
  'cuiabá': 'Dourado!',
  'américa-mg': 'Coelho!',
  'atlético-go': 'Dragão!',
  'vila nova': 'Tigre!',
  'boca jrs': 'La Mitad Más Uno!',
  'river plate': 'El Más Grande!',
}

export const CORES_CLUBE: Record<string, [string, string]> = {
  'flamengo': ['#e30613', '#000000'],
  'palmeiras': ['#006437', '#ffffff'],
  'são paulo': ['#e30613', '#000000'],
  'corinthians': ['#000000', '#ffffff'],
  'atlético-mg': ['#000000', '#ffffff'],
  'grêmio': ['#0093dd', '#000000'],
  'internacional': ['#e30613', '#ffffff'],
  'fluminense': ['#7a1226', '#006437'],
  'botafogo': ['#000000', '#ffffff'],
  'santos': ['#000000', '#ffffff'],
  'bahia': ['#0057a8', '#e30613'],
  'fortaleza': ['#035aa4', '#ee2e24'],
  'vasco': ['#000000', '#ffffff'],
  'cruzeiro': ['#0057a8', '#ffffff'],
  'bragantino': ['#e30613', '#ffffff'],
  'vitória': ['#e30613', '#000000'],
  'juventude': ['#009444', '#ffffff'],
  'ceará': ['#000000', '#ffffff'],
  'sport': ['#e30613', '#000000'],
  'mirassol': ['#ffcc00', '#009444'],
  'américa-mg': ['#009444', '#000000'],
  'athletico-pr': ['#e30613', '#000000'],
  'atlético-go': ['#e30613', '#000000'],
  'avaí': ['#0057a8', '#ffffff'],
  'botafogo-sp': ['#e30613', '#000000'],
  'chapecoense': ['#009444', '#ffffff'],
  'coritiba': ['#009444', '#ffffff'],
  'crb': ['#e30613', '#ffffff'],
  'criciúma': ['#ffcc00', '#000000'],
  'cuiabá': ['#009444', '#ffcc00'],
  'ferroviária': ['#7a1226', '#ffffff'],
  'goiás': ['#009444', '#ffffff'],
  'grêmio novorizontino': ['#ffcc00', '#000000'],
  'operário-pr': ['#000000', '#ffffff'],
  'paysandu': ['#5db9e8', '#ffffff'],
  'remo': ['#003da5', '#ffffff'],
  'vila nova': ['#e30613', '#ffffff'],
  'volta redonda': ['#ffcc00', '#000000'],
  'athletic club': ['#000000', '#ffffff'],
  'amazonas': ['#ffcc00', '#000000'],
  'abc': ['#000000', '#ffffff'],
  'anápolis': ['#e30613', '#ffffff'],
  'botafogo-pb': ['#000000', '#e30613'],
  'brusque': ['#ffcc00', '#e30613'],
  'caxias': ['#7a1226', '#0057a8'],
  'confiança': ['#0057a8', '#ffffff'],
  'csa': ['#0057a8', '#ffffff'],
  'figueirense': ['#000000', '#ffffff'],
  'floresta': ['#009444', '#ffffff'],
  'guarani': ['#009444', '#ffffff'],
  'itabaiana': ['#e30613', '#0057a8'],
  'ituano': ['#e30613', '#000000'],
  'londrina': ['#5db9e8', '#ffffff'],
  'maringá': ['#000000', '#009444'],
  'náutico': ['#e30613', '#ffffff'],
  'ponte preta': ['#000000', '#ffffff'],
  'retrô': ['#0057a8', '#ffcc00'],
  'são bernardo': ['#ffcc00', '#000000'],
  'tombense': ['#e30613', '#ffffff'],
  'ypiranga': ['#ffcc00', '#009444'],
  'água santa': ['#0057a8', '#ffffff'],
  'aparecidense': ['#0057a8', '#ffffff'],
  'asa': ['#000000', '#ffffff'],
  'barra-sc': ['#0057a8', '#ffffff'],
  'brasil de pelotas': ['#e30613', '#000000'],
  'capital-df': ['#0057a8', '#ffffff'],
  'ceilândia': ['#000000', '#ffffff'],
  'central': ['#000000', '#ffffff'],
  'goianésia': ['#0057a8', '#ffffff'],
  'hercílio luz': ['#e30613', '#ffffff'],
  'imperatriz': ['#e30613', '#ffffff'],
  'joinville': ['#000000', '#e30613'],
  'lagarto': ['#009444', '#ffffff'],
  'luverdense': ['#009444', '#ffffff'],
  'manauara': ['#009444', '#000000'],
  'maranhão': ['#0057a8', '#e30613'],
  'mixto': ['#000000', '#ffffff'],
  'monte azul': ['#0057a8', '#ffffff'],
  'parnahyba': ['#0057a8', '#ffffff'],
  'sampaio corrêa': ['#e30613', '#ffcc00'],
  'bangu': ['#e30613', '#ffffff'],
  'boavista': ['#009444', '#ffffff'],
  'campinense': ['#e30613', '#000000'],
  'cianorte': ['#e30613', '#0057a8'],
  'ferroviário': ['#e30613', '#000000'],
  'gama': ['#009444', '#ffffff'],
  'inter de limeira': ['#ffffff', '#000000'],
  'juventus-sp': ['#7a1226', '#ffffff'],
  'madureira': ['#0057a8', '#ffcc00'],
  'moto club': ['#e30613', '#000000'],
  'nacional-am': ['#0057a8', '#ffffff'],
  'pouso alegre': ['#e30613', '#000000'],
  'portuguesa': ['#e30613', '#009444'],
  'rio branco-ac': ['#e30613', '#ffffff'],
  'santa cruz': ['#e30613', '#000000'],
  'são josé-rs': ['#0057a8', '#ffffff'],
  'sergipe': ['#e30613', '#ffffff'],
  'treze': ['#000000', '#ffffff'],
  'uberlândia': ['#009444', '#ffffff'],
  'xv de piracicaba': ['#000000', '#ffffff'],
  // Clubes reais das divisões regionais maiores (pesquisa 2026).
  'abecat': ['#0046A8', '#FFFFFF'],
  'aimoré': ['#003DA5', '#FFFFFF'],
  'altamira': ['#0046A8', '#FFFFFF'],
  'amazônia independente': ['#009B3A', '#FFD100'],
  'america-rj': ['#E30613', '#FFFFFF'],
  'americano': ['#000000', '#FFFFFF'],
  'américa de morrinhos': ['#C8102E', '#FFFFFF'],
  'anapolina': ['#C8102E', '#FFFFFF'],
  'andraus': ['#003DA5', '#FFFFFF'],
  'apafut': ['#0057A8', '#FFFFFF'],
  'araruama': ['#009444', '#FFFFFF'],
  'araucária': ['#D21034', '#FFFFFF'],
  'araxá': ['#000000', '#FFFFFF'],
  'artsul': ['#009444', '#FFFFFF'],
  'atlético cearense': ['#0046A8', '#FFFFFF'],
  'atlético de alagoinhas': ['#D22630', '#003DA5'],
  'atlético itumbiara': ['#C8102E', '#000000'],
  'atlético paraense': ['#C8102E', '#000000'],
  'atlético tubarão': ['#0057A8', '#FFFFFF'],
  'audax rio': ['#F26522', '#003DA5'],
  'avenida': ['#009444', '#FFFFFF'],
  'aymorés': ['#003DA5', '#FFFFFF'],
  'azuriz': ['#0057A8', '#000000'],
  'bagé': ['#FFD200', '#000000'],
  'bahia de feira': ['#C8102E', '#003DA5'],
  'bandeirante': ['#FF0000', '#FFFFFF'],
  'barbalha': ['#0046A8', '#FFFFFF'],
  'barcelona de ilhéus': ['#004D98', '#A50044'],
  'barreiras': ['#009B3A', '#FFD100'],
  'batel': ['#D21034', '#FFFFFF'],
  'belenense': ['#0046A8', '#FFFFFF'],
  'betim': ['#FFD400', '#000000'],
  'betim b': ['#FFD400', '#000000'],
  'blumenau': ['#D21034', '#FFFFFF'],
  'boa esporte': ['#E30613', '#FFFFFF'],
  'bom jesus': ['#C8102E', '#FFFFFF'],
  'bonsucesso': ['#003DA5', '#FFFFFF'],
  'bragantino-pa': ['#0046A8', '#FFFFFF'],
  'brasil de farroupilha': ['#D21034', '#009444'],
  'cabofriense': ['#009444', '#FFFFFF'],
  'caeté': ['#0046A8', '#FFFFFF'],
  'caldense': ['#009444', '#FFFFFF'],
  'calouros do ar': ['#0046A8', '#FFFFFF'],
  'camaçari': ['#0046A8', '#FFFFFF'],
  'camboriú': ['#FFD200', '#000000'],
  'cambé': ['#D21034', '#000000'],
  'cametá': ['#0046A8', '#FFFFFF'],
  'campo grande': ['#000000', '#FFFFFF'],
  'canaã': ['#009B3A', '#FFD100'],
  'capitão poço': ['#FF6B00', '#000000'],
  'capivariano': ['#FF0000', '#FFFFFF'],
  'carajás': ['#0046A8', '#FFFFFF'],
  'carapebus': ['#009444', '#FFD400'],
  'caravaggio': ['#0057A8', '#FFFFFF'],
  'cariri': ['#0046A8', '#FFFFFF'],
  'carlos renaux': ['#003DA5', '#D21034'],
  'castanhal': ['#FFD100', '#000000'],
  'catanduva': ['#0047AB', '#FFFFFF'],
  'caucaia': ['#0046A8', '#FFFFFF'],
  'caçador': ['#D21034', '#FFFFFF'],
  'centro oeste': ['#0046A8', '#FFFFFF'],
  'city london': ['#003DA5', '#FFFFFF'],
  'coimbra': ['#003DA5', '#FFFFFF'],
  'concórdia': ['#009444', '#D21034'],
  'crac': ['#0046A8', '#FFFFFF'],
  'crateús': ['#0046A8', '#FFFFFF'],
  'crato': ['#0046A8', '#FFFFFF'],
  'cruz alta': ['#D21034', '#FFFFFF'],
  'decisão': ['#0046A8', '#FFFFFF'],
  'democrata-gv': ['#E30613', '#FFFFFF'],
  'democrata-sl': ['#E30613', '#FFFFFF'],
  'desportivo brasil': ['#0047AB', '#FFFFFF'],
  'duque de caxias': ['#003DA5', '#E30613'],
  'ec são bernardo': ['#000000', '#FFFFFF'],
  'esmac': ['#0046A8', '#FFFFFF'],
  'esporte limoeiro': ['#009B3A', '#FFFFFF'],
  'esportivo': ['#0057A8', '#FFFFFF'],
  'fc 1992': ['#0057A8', '#FFFFFF'],
  'fc acopiara': ['#C8102E', '#FFFFFF'],
  'fc cascavel': ['#FFD200', '#000000'],
  'feira': ['#0046A8', '#FFFFFF'],
  'fluminense de feira': ['#C8102E', '#009B3A'],
  'fluminense de joinville': ['#D21034', '#009444'],
  'foz do iguaçu': ['#0057A8', '#FFFFFF'],
  'francana': ['#00923F', '#FFFFFF'],
  'funorte': ['#003DA5', '#FFFFFF'],
  'futebol com vida': ['#009444', '#FFFFFF'],
  'ga farroupilha': ['#009444', '#FFFFFF'],
  'galo maringá': ['#000000', '#FFFFFF'],
  'galícia': ['#003DA5', '#FFFFFF'],
  'gavião kyikatejê': ['#C8102E', '#000000'],
  'gaúcho': ['#009444', '#FFFFFF'],
  'glória': ['#D21034', '#FFFFFF'],
  'goiatuba': ['#0046A8', '#FFFFFF'],
  'goiânia': ['#000000', '#FFFFFF'],
  'goytacaz': ['#003DA5', '#FFFFFF'],
  'gramadense': ['#003DA5', '#FFD200'],
  'grapiúna': ['#000000', '#FFD100'],
  'grêmio anápolis': ['#0046A8', '#FFFFFF'],
  'grêmio prudente': ['#0047AB', '#FFFFFF'],
  'guarani de juazeiro': ['#C8102E', '#000000'],
  'guarani de palhoça': ['#D21034', '#FFFFFF'],
  'guarani de venâncio aires': ['#D21034', '#FFFFFF'],
  'guarani-mg': ['#E30613', '#FFFFFF'],
  'guarany de bagé': ['#D21034', '#FFFFFF'],
  'guarany de sobral': ['#C8102E', '#000000'],
  'hope internacional': ['#0057A8', '#FFFFFF'],
  'horizonte': ['#0046A8', '#FFFFFF'],
  'icasa': ['#009B3A', '#FFFFFF'],
  'iguatu': ['#0046A8', '#FFFFFF'],
  'iguaçu': ['#0057A8', '#FFFFFF'],
  'independente': ['#0046A8', '#FFFFFF'],
  'inhumas': ['#C8102E', '#000000'],
  'inter de lages': ['#D21034', '#FFFFFF'],
  'inter de minas': ['#E30613', '#FFFFFF'],
  'inter de santa maria': ['#C8102E', '#FFFFFF'],
  'ipatinga': ['#009444', '#FFFFFF'],
  'iraty': ['#003DA5', '#FFFFFF'],
  'itabirito': ['#E30613', '#FFFFFF'],
  'itapipoca': ['#009B3A', '#FFFFFF'],
  'itapirense': ['#FF0000', '#FFFFFF'],
  'itumbiara': ['#0046A8', '#FFFFFF'],
  'itupiranga': ['#009B3A', '#FFFFFF'],
  'izabelense': ['#0046A8', '#FFFFFF'],
  'jacobina': ['#0046A8', '#FFFFFF'],
  'jacuipense': ['#C8102E', '#000000'],
  'jaguar': ['#000000', '#FFFFFF'],
  'jaraguá': ['#FFD200', '#000000'],
  'jataiense': ['#0046A8', '#FFFFFF'],
  'jequié': ['#0046A8', '#FFD100'],
  'juazeirense': ['#D22630', '#000000'],
  'juventus de jaraguá': ['#7A1226', '#FFFFFF'],
  'lajeadense': ['#0057A8', '#FFFFFF'],
  'laranja mecânica': ['#FF6B00', '#000000'],
  'leônico': ['#6E1423', '#FFFFFF'],
  'linense': ['#FF0000', '#FFFFFF'],
  'macaé': ['#003DA5', '#FFFFFF'],
  'maguary': ['#0046A8', '#FFFFFF'],
  'mamoré': ['#009444', '#FFFFFF'],
  'manchester catarinense': ['#D21034', '#000000'],
  'maracanã': ['#0046A8', '#FFFFFF'],
  'marajó': ['#0046A8', '#FFFFFF'],
  'maranguape': ['#009B3A', '#FFFFFF'],
  'marcílio dias': ['#0057A8', '#D21034'],
  'maricá': ['#E30613', '#FFFFFF'],
  'marília': ['#6EC6E8', '#FFFFFF'],
  'metropolitano': ['#009444', '#D21034'],
  'mineiros': ['#0046A8', '#FFFFFF'],
  'monsoon': ['#000000', '#FFFFFF'],
  'morrinhos': ['#C8102E', '#000000'],
  'nacional de muriaé': ['#E30613', '#FFFFFF'],
  'nacional-pr': ['#0057A8', '#FFFFFF'],
  'nação esportes': ['#000000', '#FFD200'],
  'niteroiense': ['#003DA5', '#FFFFFF'],
  'noroeste': ['#FF0000', '#FFFFFF'],
  'north': ['#000000', '#FFD400'],
  'nova cidade': ['#E30613', '#FFFFFF'],
  'nova iguaçu': ['#F26522', '#FFFFFF'],
  'nova lavras': ['#E30613', '#003DA5'],
  'novo esporte': ['#009444', '#FFFFFF'],
  'novo hamburgo': ['#003DA5', '#FFFFFF'],
  'novo horizonte': ['#0046A8', '#FFFFFF'],
  'novo horizonte-rs': ['#003DA5', '#FFFFFF'],
  'oeste brasil': ['#009444', '#FFD200'],
  'olaria': ['#003DA5', '#FFFFFF'],
  'osasco sporting': ['#FF0000', '#000000'],
  'pacatuba': ['#0046A8', '#FFFFFF'],
  'palmácia': ['#FFD100', '#009B3A'],
  'panambi': ['#009444', '#FFFFFF'],
  'paracatu': ['#009444', '#FFD400'],
  'paraense': ['#0046A8', '#FFFFFF'],
  'paragominas': ['#009B3A', '#FFFFFF'],
  'paranavaí': ['#D21034', '#FFFFFF'],
  'paraná clube': ['#003DA5', '#D21034'],
  'parauapebas': ['#0046A8', '#FFFFFF'],
  'passo fundo': ['#D21034', '#009444'],
  'patriotas': ['#D21034', '#003DA5'],
  'patrocinense': ['#003DA5', '#FFFFFF'],
  'paulista': ['#FF0000', '#000000'],
  'pedreira': ['#000000', '#FFFFFF'],
  'pelotas': ['#003DA5', '#FFD200'],
  'petrópolis': ['#003DA5', '#FFFFFF'],
  'pinheirense': ['#0046A8', '#FFFFFF'],
  'porto': ['#0046A8', '#FFFFFF'],
  'porto-sc': ['#0057A8', '#FFFFFF'],
  'portuguesa londrinense': ['#D21034', '#009444'],
  'portuguesa santista': ['#FF0000', '#00923F'],
  'portuguesa-rj': ['#D22630', '#006B3F'],
  'primavera': ['#FF0000', '#000000'],
  'prudentópolis': ['#D21034', '#FFFFFF'],
  'pstc': ['#D21034', '#FFFFFF'],
  'pérolas negras': ['#000000', '#FFFFFF'],
  'quixadá': ['#FFD100', '#009B3A'],
  'real clube': ['#0046A8', '#FFFFFF'],
  'real tramandaí': ['#0057A8', '#FFFFFF'],
  'redenção': ['#0046A8', '#FFFFFF'],
  'resende': ['#000000', '#FFFFFF'],
  'rio branco': ['#000000', '#FFFFFF'],
  'rio branco-pr': ['#000000', '#FFFFFF'],
  'rio claro': ['#0047AB', '#FFFFFF'],
  'rio grande': ['#D21034', '#009444'],
  'rio preto': ['#00923F', '#FFFFFF'],
  'rio verde': ['#009B3A', '#FFFFFF'],
  'riograndense': ['#D21034', '#009444'],
  'rioverdense': ['#C8102E', '#000000'],
  'royal': ['#0046A8', '#C9A227'],
  'samas': ['#D21034', '#FFFFFF'],
  'sampaio corrêa-rj': ['#003DA5', '#FFD400'],
  'santa catarina': ['#D21034', '#000000'],
  'santa cruz-rs': ['#000000', '#FFFFFF'],
  'santa rosa': ['#0046A8', '#FFFFFF'],
  'santarritense': ['#003DA5', '#FFFFFF'],
  'santo andré': ['#0047AB', '#FFFFFF'],
  'santos-pa': ['#000000', '#FFFFFF'],
  'serrano': ['#003DA5', '#FFFFFF'],
  'sertãozinho': ['#7B1E3B', '#FFFFFF'],
  'siderúrgica': ['#003DA5', '#FFFFFF'],
  'sport belém': ['#C8102E', '#000000'],
  'sport club campo mourão': ['#D21034', '#000000'],
  'ssa fc': ['#000000', '#FFD100'],
  'são bento': ['#0047AB', '#FFFFFF'],
  'são cristóvão': ['#FFFFFF', '#000000'],
  'são francisco': ['#0046A8', '#FFFFFF'],
  'são gonçalo ec': ['#003DA5', '#FFFFFF'],
  'são joseense': ['#0057A8', '#009444'],
  'são josé-sp': ['#0047AB', '#FFD200'],
  'são joão del rei ec': ['#003DA5', '#FFFFFF'],
  'são luiz': ['#D21034', '#FFFFFF'],
  'são luís': ['#0046A8', '#FFFFFF'],
  'são paulo-rg': ['#D21034', '#009444'],
  'são raimundo-pa': ['#000000', '#FFFFFF'],
  'taubaté': ['#0047AB', '#FFFFFF'],
  'tesla': ['#0046A8', '#000000'],
  'tianguá': ['#009B3A', '#FFFFFF'],
  'tirol': ['#0046A8', '#FFFFFF'],
  'toledo': ['#0057A8', '#009444'],
  'trindade': ['#C8102E', '#FFFFFF'],
  'tuna luso': ['#009B3A', '#FFFFFF'],
  'tupy de jussara': ['#009B3A', '#FFFFFF'],
  'uberaba': ['#E30613', '#FFFFFF'],
  'união barbarense': ['#000000', '#FFFFFF'],
  'união francisco beltrão': ['#0057A8', '#D21034'],
  'união frederiquense': ['#D21034', '#009444'],
  'união paraense': ['#0046A8', '#FFFFFF'],
  'união suzano': ['#FF0000', '#000000'],
  'união são joão': ['#00923F', '#FFFFFF'],
  'urt': ['#003DA5', '#FFFFFF'],
  'urumajó': ['#0046A8', '#FFFFFF'],
  'valeriodoce': ['#E30613', '#FFFFFF'],
  'velo clube': ['#FF0000', '#00923F'],
  'venda nova': ['#003DA5', '#FFFFFF'],
  'veranópolis': ['#0057A8', '#FFFFFF'],
  'vila real': ['#0046A8', '#FFFFFF'],
  'vila rica': ['#009B3A', '#FFFFFF'],
  'villa nova': ['#E30613', '#FFFFFF'],
  'vitória da conquista': ['#009B3A', '#FFFFFF'],
  'vitória das tabocas': ['#0046A8', '#E30613'],
  'votuporanguense': ['#000000', '#FFFFFF'],
  'vênus': ['#0046A8', '#FFFFFF'],
  'xv de jaú': ['#00923F', '#FFD200'],
  'águia de marabá': ['#0046A8', '#FFFFFF'],
  '2 de mayo': ['#7EC8E3', '#FFFFFF'],
  'abb': ['#003DA5', '#FFD100'],
  'academia puerto cabello': ['#003DA5', '#F26522'],
  'adt': ['#6EC6E8', '#FFFFFF'],
  'albion': ['#003DA5', '#E30613'],
  'aldosivi': ['#009444', '#FFD100'],
  'alianza': ['#003DA5', '#FFFFFF'],
  'alianza atlético': ['#0099D8', '#FFFFFF'],
  'alianza lima': ['#002D62', '#FFFFFF'],
  'always ready': ['#D22630', '#FFFFFF'],
  'américa de cali': ['#D22630', '#FFFFFF'],
  'anzoátegui': ['#FFD100', '#003DA5'],
  'argentinos juniors': ['#E30613', '#FFFFFF'],
  'atlético bucaramanga': ['#FFD200', '#009444'],
  'atlético grau': ['#E30613', '#FFD200'],
  'atlético nacional': ['#009444', '#FFFFFF'],
  'atlético tucumán': ['#7EC8E3', '#FFFFFF'],
  'aucas': ['#FFD100', '#D22630'],
  'audax italiano': ['#009444', '#FFFFFF'],
  'aurora': ['#6CACE4', '#FFFFFF'],
  'banfield': ['#009444', '#FFFFFF'],
  'barcelona sc': ['#FFD100', '#000000'],
  'barracas central': ['#E30613', '#FFFFFF'],
  'belgrano': ['#7EC8E3', '#000000'],
  'blooming': ['#00A9E0', '#003DA5'],
  'boca juniors': ['#003DA5', '#FFD100'],
  'bolívar': ['#6CACE4', '#FFFFFF'],
  'boston river': ['#E30613', '#009444'],
  'boyacá chicó': ['#00843D', '#000000'],
  'cajamarca': ['#004B8D', '#C9A227'],
  'carabobo': ['#7A1E2B', '#FFFFFF'],
  'caracas': ['#D22630', '#000000'],
  'central córdoba': ['#FFFFFF', '#000000'],
  'central español': ['#E30613', '#003DA5'],
  'cerro': ['#7EC8E3', '#FFFFFF'],
  'cerro largo': ['#003DA5', '#FFFFFF'],
  'cerro porteño': ['#003DA5', '#E30613'],
  'cienciano': ['#C8102E', '#FFFFFF'],
  'cobresal': ['#F26522', '#FFFFFF'],
  'colo-colo': ['#FFFFFF', '#000000'],
  'comerciantes unidos': ['#6C2EB9', '#FFFFFF'],
  'coquimbo unido': ['#FFD200', '#000000'],
  'cusco': ['#C9A227', '#000000'],
  'cúcuta deportivo': ['#E30613', '#000000'],
  'danubio': ['#FFFFFF', '#000000'],
  'defensa y justicia': ['#009444', '#FFD100'],
  'defensor sporting': ['#6A1B9A', '#FFFFFF'],
  'delfín sc': ['#003DA5', '#FFD100'],
  'deportes concepción': ['#6A1B9A', '#FFFFFF'],
  'deportes la serena': ['#D22630', '#FFFFFF'],
  'deportes limache': ['#E30613', '#FFFFFF'],
  'deportes tolima': ['#7A1F3D', '#FFD200'],
  'deportivo cali': ['#007A33', '#FFFFFF'],
  'deportivo cuenca': ['#D22630', '#000000'],
  'deportivo garcilaso': ['#6EC6E8', '#FFFFFF'],
  'deportivo la guaira': ['#F26522', '#003DA5'],
  'deportivo maldonado': ['#009444', '#E30613'],
  'deportivo moquegua': ['#007A33', '#FFD200'],
  'deportivo pasto': ['#004B8D', '#E30613'],
  'deportivo pereira': ['#FFD200', '#E30613'],
  'deportivo riestra': ['#FFFFFF', '#000000'],
  'deportivo táchira': ['#FFD100', '#000000'],
  'emelec': ['#003DA5', '#B0B7BC'],
  'estudiantes de mérida': ['#D22630', '#FFFFFF'],
  'estudiantes la plata': ['#E30613', '#FFFFFF'],
  'estudiantes río cuarto': ['#7EC8E3', '#FFFFFF'],
  'everton': ['#FFD200', '#003DA5'],
  'gimnasia la plata': ['#FFFFFF', '#003DA5'],
  'gimnasia mendoza': ['#FFFFFF', '#000000'],
  'guabirá': ['#D22630', '#003DA5'],
  'guaraní': ['#FFD100', '#000000'],
  'guayaquil city fc': ['#00A9E0', '#002D62'],
  'gv san josé': ['#FFFFFF', '#003DA5'],
  'huachipato': ['#003DA5', '#000000'],
  'huracán': ['#FFFFFF', '#E30613'],
  'independiente': ['#E30613', '#FFFFFF'],
  'independiente del valle': ['#001E50', '#000000'],
  'independiente medellín': ['#E30613', '#002D62'],
  'independiente petrolero': ['#D22630', '#FFFFFF'],
  'independiente rivadavia': ['#003DA5', '#FFFFFF'],
  'instituto': ['#E30613', '#FFFFFF'],
  'internacional de bogotá': ['#000000', '#C9A227'],
  'jaguares': ['#0099D8', '#FFFFFF'],
  'juan pablo ii college': ['#FFD200', '#FFFFFF'],
  'junior': ['#E30613', '#FFFFFF'],
  'juventud': ['#003DA5', '#FFFFFF'],
  'lanús': ['#7A1F2B', '#FFFFFF'],
  'ldu quito': ['#FFFFFF', '#003DA5'],
  'leones fc': ['#D22630', '#000000'],
  'libertad': ['#000000', '#FFFFFF'],
  'libertad fc': ['#F26522', '#000000'],
  'liverpool': ['#000000', '#003DA5'],
  'llaneros': ['#000000', '#FFFFFF'],
  'los chankas': ['#E30613', '#FFD200'],
  'macará': ['#6CACE4', '#FFFFFF'],
  'manta fc': ['#6CACE4', '#FFFFFF'],
  'melgar': ['#C8102E', '#000000'],
  'metropolitanos': ['#5B2C6F', '#FFFFFF'],
  'millonarios': ['#004B8D', '#FFFFFF'],
  'monagas': ['#003DA5', '#D22630'],
  'montevideo city torque': ['#7EC8E3', '#FFFFFF'],
  'montevideo wanderers': ['#FFFFFF', '#000000'],
  'mushuc runa': ['#009444', '#D22630'],
  'nacional': ['#FFFFFF', '#E30613'],
  'nacional potosí': ['#D22630', '#FFFFFF'],
  'newell\'s old boys': ['#E30613', '#000000'],
  'o\'higgins': ['#7EC8E3', '#FFFFFF'],
  'olimpia': ['#FFFFFF', '#000000'],
  'once caldas': ['#FFFFFF', '#007A33'],
  'orense sc': ['#009444', '#FFD100'],
  'oriente petrolero': ['#009444', '#FFFFFF'],
  'palestino': ['#D22630', '#009444'],
  'peñarol': ['#FFD100', '#000000'],
  'platense': ['#6B3A2A', '#FFFFFF'],
  'progreso': ['#FFD100', '#E30613'],
  'racing club': ['#7EC8E3', '#FFFFFF'],
  'racing montevideo': ['#7EC8E3', '#FFFFFF'],
  'rayo zuliano': ['#FFD100', '#003DA5'],
  'real oruro': ['#D22630', '#003DA5'],
  'real potosí': ['#D22630', '#FFFFFF'],
  'real tomayapo': ['#009444', '#FFFFFF'],
  'recoleta': ['#FFD100', '#000000'],
  'rosario central': ['#FFD100', '#003DA5'],
  'rubio ñu': ['#FFFFFF', '#009444'],
  'san antonio bulo bulo': ['#003DA5', '#FFFFFF'],
  'san lorenzo': ['#003DA5', '#E30613'],
  'santa fe': ['#E30613', '#FFFFFF'],
  'sarmiento': ['#009444', '#FFFFFF'],
  'sport boys': ['#F4A6C0', '#000000'],
  'sport huancayo': ['#E30613', '#FFD200'],
  'sporting cristal': ['#6EC6E8', '#FFFFFF'],
  'sportivo ameliano': ['#7EC8E3', '#FFFFFF'],
  'sportivo luqueño': ['#FFD100', '#003DA5'],
  'sportivo san lorenzo': ['#E30613', '#FFFFFF'],
  'sportivo trinidense': ['#FFD100', '#003DA5'],
  'talleres': ['#003DA5', '#FFFFFF'],
  'the strongest': ['#FFD100', '#000000'],
  'tigre': ['#003DA5', '#E30613'],
  'trujillanos': ['#FFD100', '#6B3A1F'],
  'técnico universitario': ['#D22630', '#FFFFFF'],
  'universidad católica': ['#6CACE4', '#003DA5'],
  'universidad central (ucv)': ['#003DA5', '#FFFFFF'],
  'universidad de chile': ['#001F5B', '#FFFFFF'],
  'universidad de concepción': ['#FFD200', '#003DA5'],
  'universitario': ['#FFF3D6', '#7A1F3D'],
  'universitario de vinto': ['#D22630', '#003DA5'],
  'unión': ['#E30613', '#FFFFFF'],
  'unión la calera': ['#D22630', '#FFFFFF'],
  'utc': ['#FFF3D6', '#004B8D'],
  'vélez sarsfield': ['#003DA5', '#FFFFFF'],
  'zamora': ['#000000', '#FFFFFF'],
  'águilas doradas': ['#FFD200', '#000000'],
  'ñublense': ['#D22630', '#FFFFFF'],
}

export const ESCUDOS_CLUBE: Record<string, string> = {
  'atlético-mg': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/Atletico-MG-escudo-onde-assistir.webp',
  'bahia': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-bahia-4096.png',
  'botafogo': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/escudo-do-botafogo.png',
  'bragantino': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-red-bull-bragantino-4096.png',
  'corinthians': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-corinthians-4096.png',
  'cruzeiro': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/Cruzeiro-PNG-Pic.png',
  'flamengo': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/escudo-flamengo-1.png',
  'fluminense': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/escudo_fluminense.png',
  'fortaleza': 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Fortaleza_Esporte_Clube_logo.svg/500px-Fortaleza_Esporte_Clube_logo.svg.png',
  'grêmio': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-gremio-4096.png',
  'internacional': 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Sport_Club_Internacional_logo.svg/500px-Sport_Club_Internacional_logo.svg.png',
  'mirassol': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/Mirassol-escudo-onde-assistir.webp',
  'palmeiras': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/escudo-palmeiras.png',
  'santos': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/Santos-FC-Transparent-Background.png',
  'são paulo': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-sao-paulo-4096.png',
  'vasco': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-vasco-da-gama-4096.png',
}

// Nomes como vêm nas bases dos jogos (catálogo de torneios) → chave cadastrada.
const APELIDOS_CLUBE: Record<string, string> = {
  'cr flamengo': 'flamengo', 'sc internacional': 'internacional',
  'fluminense fc': 'fluminense', 'grêmio fbpa': 'grêmio',
  'mirassol fc': 'mirassol', 'são paulo f.c.': 'são paulo',
  'ec bahia': 'bahia', 'santos fc': 'santos',
  'cr vasco da gama': 'vasco', 'vasco da gama': 'vasco',
  'ec vitória': 'vitória', 'red bull bragantino': 'bragantino',
  'botafogo fr': 'botafogo', 'coritiba fbc': 'coritiba',
  'chapecoense af': 'chapecoense', 'athletico paranaense': 'athletico-pr',
  'atlético mineiro': 'atlético-mg', 'américa mineiro': 'américa-mg',
  'atlético goianiense': 'atlético-go', 'operário ferroviário': 'operário-pr',
}

const chave = (nome?: string | null) => {
  const bruto = (nome || '').trim().toLowerCase()
  if (CORES_CLUBE[bruto] || ESCUDOS_CLUBE[bruto] || ESCUDOS_OFICIAIS[bruto] || LEMAS_CLUBE[bruto]) return bruto
  if (APELIDOS_CLUBE[bruto]) return APELIDOS_CLUBE[bruto]
  // Remove siglas societárias comuns (FC, EC, SC, CR, FR, AF, FBC, FBPA).
  const limpo = bruto.replace(/\b(fc|ec|sc|cr|fr|af|fbc|fbpa|f\.c\.)\b\.?/g, ' ')
    .replace(/\s+/g, ' ').trim()
  return APELIDOS_CLUBE[limpo] || limpo
}

export const lemaDoClube = (nome?: string | null) =>
  LEMAS_CLUBE[chave(nome)] || 'Sua casa, sua torcida, sua história.'

export function siglaDoClube(nome?: string | null): string {
  const palavras = (nome || 'Clube').replace(/[-/]/g, ' ').split(/\s+/).filter(Boolean)
  if (palavras.length === 1) return palavras[0].slice(0, 3).toUpperCase()
  return palavras.map((p) => p[0]).join('').slice(0, 3).toUpperCase()
}

export type IdentidadeClube = {
  primaria: string
  secundaria: string
  lema: string
  escudo: string | null
  sigla: string
  temTema: boolean
}

export function identidadeDoClube(nome?: string | null): IdentidadeClube {
  const cores = CORES_CLUBE[chave(nome)]
  return {
    primaria: cores?.[0] || '#065f46',
    secundaria: cores?.[1] || '#facc15',
    lema: lemaDoClube(nome),
    escudo: ESCUDOS_CLUBE[chave(nome)] || ESCUDOS_OFICIAIS[chave(nome)] || null,
    sigla: siglaDoClube(chave(nome)),
    temTema: !!cores,
  }
}
