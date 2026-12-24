"""Gera as provas de outras bancas com enunciado, alternativas e figura.
Uso, na raiz do repositório: python scripts/bancas/gerar.py ../conteudo-ped/provas ../Biblioteca/provas
Para só algumas: acrescente os ids no fim. Prova nova entra primeiro em scripts/bancas/novas.json.
Lê as questões já extraídas e os cadernos originais (fora do repositório). Precisa do PyMuPDF."""
import json, re, subprocess, sys, unicodedata, collections
from pathlib import Path
import pymupdf as fitz

ORIGEM, CADERNOS, SAIDA = Path(sys.argv[1]), Path(sys.argv[2]), Path("public/provas")
NOVAS = json.loads(Path("scripts/bancas/novas.json").read_text(encoding="utf-8"))
SO = set(sys.argv[3:])  # com ids, refaz só essas provas e compara as repetidas com o que já está publicado
# A banca retirou a imagem destas questões; sem ela não há como responder.
# Falam de imagem ou curva no texto, mas o caderno não traz figura nenhuma: podem entrar assim.
SEM_FIGURA_MESMO = {tuple(x) for x in json.loads(Path("scripts/bancas/sem-figura.json").read_text(encoding="utf-8"))}
SEM_IMAGEM = {("fuvest-especialidades-pediatricas-2025", n) for n in (5, 21, 49)} | {("fuvest-2026-acesso-direto", 62), ("fuvest-2026-acesso-direto", 63)} | {("revalida-2015-acesso-direto", 28)}  # gráfico sem a legenda das linhas
# Conferidas no olho, página a página: (página, [retângulos], letras das alternativas). None tira o que não é figura.
FUV, U20, U21, N21 = "fuvest-especialidades-pediatricas-2025", "ufg-2020-pneumologia-pediatrica", "ufg-2021-pre-requisito-pediatria", "ufg-2021-pre-requisito-pediatria-nefrologia"
CURVA, TABELA = (5, [(38, 169, 549, 530)], ""), (12, [(143, 106, 450, 533)], "")
F23, F26 = "fuvest-2023-especialidades-pediatricas", "fuvest-2026-especialidades-pediatricas"
TORAX = [(31, (327, 291, 545, 522), "Tórax esquerdo"), (31, (325, 533, 546, 778), "Tórax esquerdo"), (32, (50, 54, 288, 251), "Tórax esquerdo"), (32, (50, 286, 283, 513), "Tórax direito"), (32, (50, 519, 284, 706), "Tórax direito"), (32, (319, 55, 555, 248), "Tórax direito")]
ABDOME = [(33, (61, 71, 272, 222), ""), (33, (62, 227, 271, 375), ""), (33, (63, 381, 270, 544), ""), (33, (61, 550, 272, 700), "")]
CARTEIRA = (9, [(45, 298, 548, 528)], "")
F24, A24 = "fuvest-2024-especialidades-pediatricas", "fuvest-2024-acesso-direto"
FIXAS = {
    # A camada de texto destes cadernos é embaralhada: nada se acha por busca, então todas as figuras vão marcadas à mão.
    (F24, 9): [(3, (327, 597, 546, 702), "")],
    (F24, 10): [(4, (37, 131, 280, 275), "")],
    (F24, 11): [(4, (59, 526, 259, 655), "")],
    (F24, 12): [(4, (369, 131, 504, 224), ""), (4, (369, 237, 504, 297), ""), (4, (369, 410, 504, 563), "")],  # sem a foto da genitália da criança; as outras três bastam
    (F24, 13): [(5, (90, 119, 228, 317), "")],
    (F24, 16): [(5, (317, 145, 556, 279), "")],
    (F24, 20): [(6, (65, 344, 253, 550), "")],
    (F24, 22): [(6, (335, 131, 538, 309), "")],
    (F24, 31): [(8, (66, 113, 251, 260), ""), (8, (36, 303, 254, 797), "")],
    (F24, 32): [(8, (370, 144, 503, 277), ""), (8, (370, 289, 503, 423), ""), (8, (370, 435, 503, 584), "")],
    (F24, 33): [(9, (48, 126, 268, 285), "")],
    (F24, 34): [(9, (48, 126, 268, 285), "")],
    (F24, 38): [(10, (48, 175, 269, 344), "")],
    (F24, 39): [(10, (48, 175, 269, 344), "")],
    (F24, 60): [(14, (333, 143, 540, 315), "")],
    (F24, 63): [(15, (334, 316, 539, 521), "")],
    (F24, 74): [(18, (64, 207, 531, 447), "")],
    (F24, 80): (19, [(340, 108, 474, 270), (340, 274, 474, 422), (340, 428, 474, 593), (340, 601, 474, 761)], "ABCD"),
    (F24, 83): [(20, (43, 506, 274, 653), "")],
    (F24, 84): [(20, (43, 506, 274, 653), "")],
    (F24, 89): [(21, (359, 260, 513, 362), "")],
    (F24, 90): [(21, (366, 546, 507, 712), "")],
    (F24, 91): [(22, (84, 128, 233, 272), "")],
    (F24, 94): [(22, (353, 206, 521, 560), "")],
    (F24, 95): [(22, (353, 206, 521, 560), "")],
    (F24, 100): [(24, (56, 138, 262, 299), ""), (24, (56, 307, 262, 438), "")],
    (F24, 101): [(24, (56, 138, 262, 299), ""), (24, (56, 307, 262, 438), "")],
    (F24, 103): [(24, (360, 433, 513, 652), "")],
    (F24, 104): [(24, (360, 433, 513, 652), "")],
    (F24, 110): [(25, (327, 347, 546, 504), "")],
    (F24, 112): [(26, (39, 119, 279, 263), "")],
    (F24, 113): [(26, (42, 453, 275, 612), "")],
    (F24, 114): [(26, (315, 41, 558, 131), "")],
    (F24, 115): [(26, (335, 333, 537, 467), ""), (26, (317, 516, 556, 629), "")],
    (F24, 116): [(27, (50, 119, 268, 299), "")],
    (F24, 117): [(27, (91, 477, 226, 653), "")],
    (F24, 118): [(27, (353, 107, 520, 318), "")],
    (F24, 119): [(27, (353, 507, 520, 662), "")],
    (F24, 120): [(28, (42, 107, 275, 239), "")],
    (A24, 1): [(3, (68, 151, 528, 278), ""), (3, (181, 302, 414, 515), "")],
    (A24, 2): [(3, (68, 151, 528, 278), ""), (3, (181, 302, 414, 515), ""), (4, (38, 118, 452, 518), "")],
    (A24, 9): [(6, (75, 255, 234, 407), "")],
    (A24, 10): [(6, (43, 677, 273, 787), ""), (6, (321, 41, 552, 211), "")],
    (A24, 11): [(6, (363, 566, 510, 685), "")],
    (A24, 12): (7, [(62, 296, 245, 409), (62, 418, 245, 531), (62, 540, 245, 653), (62, 662, 245, 775)], "ABCD"),
    (A24, 15): [(8, (41, 334, 271, 452), ""), (8, (41, 456, 272, 568), ""), (8, (76, 571, 237, 780), "")],
    (A24, 19): [(9, (42, 642, 277, 789), "")],
    ("hcpa-2022-acesso-direto", 2): (3, [(55, 466, 274, 666)], ""),
    ("enare-2026-hematologia-e-hemoterapia-pediatrica", 2): (3, [(43, 382, 284, 606)], ""),
    ("enare-2026-hematologia-e-hemoterapia-pediatrica", 10): (5, [(81, 154, 244, 319)], ""),
    ("enare-2026-hematologia-e-hemoterapia-pediatrica", 16): (7, [(322, 383, 543, 561)], ""),
    ("enare-2025-hematologia-e-hemoterapia-pediatrica", 22): (6, [(48, 510, 278, 699)], ""),
    ("enare-2026-oncologia-pediatrica", 26): (8, [(49, 108, 546, 302)], ""),
    ("ses-pe-2026-grupo-17-endocrinologia-pediatrica", 3): (3, [(109, 568, 486, 787)], ""),
    ("ses-pe-2026-grupo-17-endocrinologia-pediatrica", 4): (3, [(109, 568, 486, 787)], ""),
    ("ufg-2015-acesso-direto", 82): (17, [(361, 152, 490, 306)], ""),
    ("uepa-2022-pediatria", 50): None,
    ("ufg-2018-pr-pneumologia-pediatrica", 27): (8, [(308, 339, 562, 372)], ""),
    ("ufg-2018-pr-pneumologia-pediatrica", 28): (9, [(45, 231, 275, 427)], ""),
    ("ufg-2018-pr-pneumologia-pediatrica", 29): (9, [(45, 231, 275, 427)], ""),
    ("ufg-2018-pr-pneumologia-pediatrica", 30): (9, [(326, 101, 543, 316)], ""),
    ("ufg-2015-acesso-direto", 81): None,
    ("ufg-2015-acesso-direto", 83): (17, [(361, 152, 490, 306)], ""),
    ("enare-2024-hematologia-e-hemoterapia-pediatrica", 17): (5, [(313, 138, 548, 294)], ""),
    ("ufg-2016-pneumologia-pediatrica", 46): (12, [(76, 100, 500, 196)], ""),
    ("hcpa-2023-pr-endocrinologia-pediatrica", 20): None,
    ("hcpa-2026-pr-endocrinologia-pediatrica", 3): None,
    ("ufcspa-2025-pr-cardiologia-pediatrica", 7): None,
    ("hcpa-2026-pr-endocrinologia-pediatrica", 1): [(48, fitz.Rect(60, 98, 392, 304), "Figura 1: Gráfico de crescimento"), (48, fitz.Rect(406, 107, 502, 312), "Figura 2: Raio X da idade óssea")],
    ("hcpa-2021-pr-endocrinologia-pediatrica", 12): (37, [(66, 454, 530, 563)], ""),
    ("upenet-2013-huoc-pneumologista-pediatrico", 43): (13, [(213, 176, 396, 335)], ""),
    ("upenet-2013-huoc-pneumologista-pediatrico", 44): None,
    ("upenet-2013-huoc-pneumologista-pediatrico", 46): (13, [(57, 618, 266, 773)], ""),
    ("upenet-2013-huoc-pneumologista-pediatrico", 47): (14, [(57, 89, 153, 238)], ""),
    ("upenet-2013-huoc-intensivista-pediatrico", 43): [(11, fitz.Rect(57, 540, 386, 694), "Paciente A"), (12, fitz.Rect(64, 43, 357, 190), "Paciente B"), (12, fitz.Rect(60, 226, 334, 370), "Paciente C")],
    ("upenet-2013-huoc-intensivista-pediatrico", 44): (12, [(46, 488, 505, 690)], ""),
    ("ses-pe-2011-grupo-05-pediatria", 6): (3, [(50, 84, 560, 362)], ""),
    ("fuvest-2023-acesso-direto", 115): (42, [(152, 249, 458, 479)], ""),
    ("fuvest-2023-acesso-direto", 12): (7, [(50, 435, 291, 616)], ""),
    ("fuvest-2023-acesso-direto", 83): [(26, fitz.Rect(78, 210, 355, 325), "A"), (26, fitz.Rect(78, 336, 355, 454), "B"), (26, fitz.Rect(78, 464, 355, 583), "C"), (26, fitz.Rect(78, 593, 355, 710), "D")],
    ("fuvest-2023-acesso-direto", 97): (30, [(347, 399, 452, 496), (347, 507, 452, 581), (347, 591, 458, 685), (347, 696, 459, 788)], "ABCD"),
    ("fuvest-2023-acesso-direto", 113): [(39, fitz.Rect(92, 428, 410, 644), "A"), (40, fitz.Rect(91, 55, 388, 257), "B"), (40, fitz.Rect(91, 276, 400, 494), "C"), (40, fitz.Rect(91, 506, 416, 750), "D")],
    ("fuvest-2023-acesso-direto", 114): (41, [(78, 240, 243, 434), (79, 444, 241, 629), (276, 240, 444, 433), (277, 444, 443, 623)], "ABCD"),
    ("fuvest-2023-acesso-direto", 116): [(42, fitz.Rect(152, 249, 458, 479), "Radiografia"), (43, fitz.Rect(78, 96, 430, 250), "A"), (43, fitz.Rect(78, 262, 430, 414), "B"), (43, fitz.Rect(78, 424, 430, 584), "C"), (43, fitz.Rect(78, 590, 430, 754), "D")],
    ("uepa-2021-acesso-direto", 63): None,
    ("uepa-2022-acesso-direto", 23): None,
    ("fuvest-2025-acesso-direto", 73): None,
    ("fuvest-2025-acesso-direto", 99): (36, [(78, 124, 518, 247)], ""),
    ("fuvest-2025-acesso-direto", 100): (36, [(73, 467, 522, 620)], ""),
    ("ufsc-2011-acesso-direto", 47): None,
    ("ufsc-2013-acesso-direto", 69): (18, [(98, 316, 512, 403)], ""),
    ("ufsc-2017-acesso-direto", 72): None,
    ("fuvest-2025-acesso-direto", 104): (38, [(62, 278, 178, 379), (62, 381, 179, 483), (62, 489, 216, 637), (62, 647, 216, 767)], "ABCD"),
    ("fuvest-2025-acesso-direto", 114): (41, [(345, 133, 496, 284), (345, 291, 496, 438), (345, 445, 496, 586), (345, 594, 496, 732)], "ABCD"),
    ("fuvest-2025-acesso-direto", 117): [(43, fitz.Rect(190, 164, 404, 313), ""), (43, fitz.Rect(62, 349, 226, 451), "A"), (43, fitz.Rect(62, 456, 226, 562), "B"), (43, fitz.Rect(62, 567, 226, 672), "C"), (43, fitz.Rect(62, 677, 226, 783), "D")],
    ("fuvest-2025-acesso-direto", 119): (45, [(62, 133, 171, 269), (62, 274, 170, 411), (62, 416, 176, 552), (62, 558, 174, 694)], "ABCD"),
    ("fuvest-2026-acesso-direto", 49): (19, [(63, 305, 204, 415), (63, 423, 204, 533), (63, 541, 204, 651), (63, 659, 204, 770)], "ABCD"),
    ("fuvest-2026-acesso-direto", 50): (19, [(356, 102, 517, 282)], ""),
    ("fuvest-2026-acesso-direto", 51): None,
    ("fuvest-2026-acesso-direto", 54): (21, [(63, 581, 184, 630), (63, 633, 185, 692), (63, 698, 185, 730), (63, 741, 185, 784)], "ABCD"),
    ("fuvest-2026-acesso-direto", 55): (21, [(324, 220, 556, 570)], ""),
    ("fuvest-2026-acesso-direto", 66): [(26, fitz.Rect(193, 123, 402, 282), ""), (26, fitz.Rect(63, 315, 331, 409), "A"), (26, fitz.Rect(63, 420, 223, 544), "B"), (26, fitz.Rect(63, 547, 221, 661), "C"), (26, fitz.Rect(63, 666, 222, 791), "D")],
    ("fuvest-2026-acesso-direto", 69): (27, [(345, 210, 492, 320), (345, 328, 495, 431), (345, 439, 486, 549), (345, 561, 493, 658)], "ABCD"),
    ("fuvest-2026-acesso-direto", 70): [(28, fitz.Rect(38, 210, 279, 337), "Prévio"), (28, fitz.Rect(38, 359, 279, 486), "Atual"), (28, fitz.Rect(68, 540, 209, 647), "A"), (28, fitz.Rect(68, 655, 209, 766), "B"), (28, fitz.Rect(345, 41, 487, 148), "C"), (28, fitz.Rect(345, 157, 487, 263), "D")],
    ("fuvest-2026-acesso-direto", 71): (28, [(328, 400, 545, 602)], ""),
    ("fuvest-2026-acesso-direto", 72): [(29, fitz.Rect(82, a, 451, b), l) for a, b, l in ((134, 232, "A"), (232, 330, "B"), (335, 420, "C"), (429, 514, "D"))],
    ("ses-go-2023-acesso-direto", 20): None,
    ("revalida-2013-acesso-direto", 9): (4, [(184, 536, 411, 705)], ""),
    ("revalida-2013-acesso-direto", 30): [(11, fitz.Rect(140, 102, 458, 792), ""), (12, fitz.Rect(144, 76, 484, 621), "")],
    ("ses-pe-2024-acesso-direto-pediatria", 74): [(20, fitz.Rect(201, 382, 394, 528), ""), (20, fitz.Rect(128, 560, 460, 785), "")],
    ("ses-pe-2024-acesso-direto-pediatria", 77): [(21, fitz.Rect(166, 643, 440, 790), "")],
    ("ses-pe-2020-acesso-direto-pediatria", 67): None,
    ("ses-pe-2020-acesso-direto-pediatria", 68): [(15, fitz.Rect(123, 473, 472, 639), "")],
    (FUV, 51): (12, [(340, 231, 510, 380), (340, 383, 510, 514), (340, 518, 510, 637), (340, 640, 510, 786)], "ABCD"),
    (FUV, 52): (13, [(34, 243, 283, 449), (74, 510, 243, 672)], ""),
    (FUV, 53): (13, [(320, 107, 552, 310)], ""),
    (FUV, 69): (17, [(34, 435, 286, 611)], ""),
    (FUV, 70): (17, [(312, 180, 569, 375)], ""),
    (FUV, 89): (23, [(62, 462, 204, 605), (62, 611, 204, 765), (340, 43, 482, 203), (340, 209, 482, 358)], "ABCD"),
    (FUV, 90): None,
    (U20, 29): None, (U20, 30): (8, [(308, 482, 432, 646), (438, 482, 563, 648)], ""),
    (U21, 15): None, (U21, 16): CURVA, (U21, 17): CURVA,
    (N21, 48): None, (N21, 49): TABELA, (N21, 50): TABELA,
    ("ufg-2022-neonatologia", 29): CARTEIRA, ("ufg-2022-neonatologia", 30): CARTEIRA,
    # Lista: (página, retângulo, legenda), empilhados.
    (F26, 59): [(13, (60, 105, 536, 341), "Eletrocardiograma"), (13, (68, 429, 266, 577), "A"), (13, (68, 594, 239, 747), "B"), (13, (328, 423, 514, 583), "C"), (13, (328, 600, 519, 741), "D")],
    (F26, 60): [(13, (60, 105, 536, 341), ""), (14, (74, 110, 244, 272), "")],
    (F26, 101): [(24, (70, 106, 292, 313), "Janela paraesternal eixo longo"), (24, (303, 106, 525, 313), "Janela paraesternal eixo curto")],
    (F26, 103): None, (F26, 120): None,
    (F26, 105): [(25, (52, 319, 543, 540))], (F26, 108): [(25, (52, 319, 543, 540))],
    (F26, 106): [(25, (52, 319, 543, 540), ""), (26, (52, 102, 265, 275), ""), (26, (52, 277, 265, 436), "")],
    (F26, 109): [(25, (52, 319, 543, 540), ""), (27, (81, 109, 236, 256), "")],
    (F23, 133): TORAX, (F23, 134): ABDOME, (F23, 135): ABDOME,
    ("sbp-ten-2017", 70): None, ("sbp-ten-2018", 70): None,
}
# Trechos que a extração perdeu ou colou, refeitos do caderno.
TROCAS = {
    ("ses-pe-2026-grupo-22-neurologia-pediatrica", 45): ("atende os seguintes casos:", """atende os seguintes casos:

Caso 1. Menina, 5 anos, foi levada à consulta de rotina pelos pais. Relatam que estão passando por um divórcio e a filha está com dificuldades de se adaptar à nova rotina. Questionam o que podem fazer para ajudar nesse processo, pois percebem que a criança está mais quieta e triste.

Caso 2. Menino de 8 anos chega à consulta acompanhado por avó. Cuidadora traz como queixa que neto está mais agressivo, desde que o pai foi preso. Atualmente está morando com os avós, e a mãe o visita durante a semana dependendo dos horários de trabalho.

Caso 3. Criança do sexo masculino, 3 anos, iniciou há 1 mês a vida escolar. Genitora refere que, nos primeiros dias de adaptação, chorou pedindo para voltar para casa. Hoje, no entanto, já conta quais brincadeiras fizeram na escola e fala dos amigos que fez. A mãe está preocupada, pois ainda precisou buscá-lo mais cedo um dia na última semana devido aos pedidos da criança.

Ao fim do expediente, você reflete sobre os efeitos dos fatores estressantes no desenvolvimento infantil e classifica, respectivamente, os pacientes acima em relação aos tipos de estresse da seguinte forma:"""),
}
RODAPE = re.compile(r"\s*GRUPO \d+ [-–/] [A-ZÀ-Ú0-9 ]+[-–]?\s*$")
TABELA_VAZIA = re.compile(r" Idade Ao nascer Meses Anos 2 3 4.*?Palivizumabe")
TEMAS = json.loads(Path("scripts/bancas/temas.json").read_text(encoding="utf-8"))

ALTERNATIVAS_EM_IMAGEM = {("fuvest-2023-acesso-direto", n) for n in (83, 97, 113, 114)} | {("fuvest-2025-acesso-direto", n) for n in (104, 114, 117, 119)} | {("fuvest-2026-acesso-direto", n) for n in (49, 54, 66, 69, 70, 72)} | {(FUV, 51), (FUV, 89), (F26, 59), (F24, 31), (F24, 80), (A24, 12)}
CITA = re.compile(r"\b(figuras?|imagem|imagens|gráficos?|curvas?|tabelas?|quadro abaixo|quadro a seguir|traçado|fotografia|foto|heredograma)\b|radiografias?[^.]{0,40}(a seguir|abaixo)|(a seguir|abaixo)[^.]{0,20}radiografia|observe" + r"|esfregaço[^.:]{0,45}(?:abaixo|a seguir)|(?:raio x|radiografia|tomografia|HPLC|cromatografia|eletroforese|eletrocardiograma|genotipagem)[^:]{0,90}(?:reproduzid|mostrad)[ao]s? (?:abaixo|a seguir)", re.I)
FIG = r"(?:figura|imag(?:em|ens)|gráfico|tabela|quadro|traçado|foto(?:grafia)?|radiografia|raio-?x|tomografia|ressonância|ultrassonografia|eletrocardiograma|ecg|eeg|heredograma|heredrograma|lâmina|curva|esquema|fluxograma|mapa)s?"
# Só quando o texto manda olhar para algo que deveria estar na página.
APONTA = re.compile(FIG + r"[^.?:]{0,45}(?:a seguir|abaixo|ao lado|em anexo|anex[ao]s?|mostrad[ao]s?|apresentad[ao]s? (?:a seguir|abaixo|acima)|seguinte)\b|(?:a seguir|abaixo|seguintes?)[^.?:]{0,12} " + FIG + r"|(?:observe|analise|veja|conforme|segundo)\s+(?:a|o|as|os)?\s*" + FIG + r"|esfregaço[^.:]{0,45}(?:abaixo|a seguir)|(?:raio x|radiografia|tomografia|HPLC|cromatografia|eletroforese|eletrocardiograma|genotipagem)[^:]{0,90}(?:reproduzid|mostrad)[ao]s? (?:abaixo|a seguir)", re.I)
ler = lambda p: json.loads(p.read_text(encoding="utf-8"))
def norma(s): return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", s.lower()))
palavra = re.compile(r"[a-zà-úâêôãõç]+", re.I)

catalogo, temas = ler(SAIDA / "catalogo.json"), ler(SAIDA / "temas.json")
externas = [p for p in catalogo if p["tipo"] == "externa"] + [p for p in NOVAS if p["id"] not in {c["id"] for c in catalogo}]
externas = [p for p in externas if not SO or p["id"] in SO]
# Concursos que juntam português e matemática: só as questões da especialidade.
ENUNCIADOS = json.loads(Path("scripts/bancas/enunciados.json").read_text(encoding="utf-8"))
ALTERNATIVAS = json.loads(Path("scripts/bancas/alternativas.json").read_text(encoding="utf-8"))  # trechos que o texto do arquivo perdeu, copiados da página
SOMENTE = json.loads(Path("scripts/bancas/somente.json").read_text(encoding="utf-8"))
brutas = {p["id"]: [q for q in ler(ORIGEM / (p["id"] + ".json")) if p["id"] not in SOMENTE or SOMENTE[p["id"]][0] <= q["numero"] <= SOMENTE[p["id"]][1]] for p in externas}
vocab = collections.Counter()
for arq in SAIDA.glob("tep-*.json"): vocab.update(w.lower() for w in palavra.findall(arq.read_text(encoding="utf-8")))
for lista in brutas.values():
    for q in lista: vocab.update(w.lower() for w in palavra.findall((q["enunciado"] or "") + " " + " ".join(v or "" for v in q["alternativas"].values())))

SIMBOLOS = str.maketrans({"\uf0b7": "•", "\uf0fc": "•", "\uf0a7": "•", "\uf0d8": "•", "\uf0ad": "↑", "\uf0af": "↓", "\uf0b3": "≥", "\uf0a3": "≤", "\uf03c": "<", "\uf03e": ">", "\uf0b0": "°", "\uf0b1": "±", "\uf06d": "µ", "\uf061": "α", "\uf062": "β", "\uf0ae": "→", "„": "“", "‟": "”", "\u00ad": None, "\u200b": None})
def limpo(s):
    s = unicodedata.normalize("NFC", s).translate(SIMBOLOS)
    s = re.sub("([ﬀ-ﬄ]) ?(?=[a-zà-ú])", lambda m: unicodedata.normalize("NFKC", m[1]), s)  # "reﬂ uxo"
    def ligadura(m):  # "eletrocardiográ? co": a transcrição perdeu fi, fl ou ffi
        for l in ("fi", "fl", "ffi", "ff"):
            if vocab[(m[1] + l + m[2]).lower()]: return m[1] + l + m[2]
        return m[0]
    s = re.sub(r"([a-zà-ú]*)\? ?([a-zà-ú]+)", ligadura, s)
    s = re.sub(r" \? (?=[\wÀ-Ú])", " – ", s)
    s = re.sub(r"(^|[\s(])\?(\w[^?\n]{0,120}?)\?(?=[\s.,;:)]|$)", r"\1“\2”", s)  # aspas perdidas na transcrição
    def une(m):
        a, b = m.group(1), m.group(2)
        return a + b if vocab[(a + b).lower()] and (vocab[a.lower()] < vocab[(a + b).lower()]) else m.group(0)
    s = re.sub(r"([a-zà-úâêôãõç]+) ?- ([a-zà-úâêôãõç]+)", une, s, flags=re.I)
    return re.sub(r"[ \t]+", " ", s).strip()

def procura(pag, texto, tamanhos=(60, 40, 25, 15)):
    texto = re.sub(r"\s+", " ", texto or "").strip()
    for tam in tamanhos:
        rs = len(texto) >= 8 and pag.search_for(texto[:tam])
        if rs: return rs
    return []

def figuras(pid, lista):
    """Cada imagem vai para a questão que começa antes dela; imagem no caso comum vai para todas as questões do caso."""
    doc = fitz.open(CADERNOS / pid / "original.pdf")
    caixas, vistas = collections.defaultdict(list), collections.Counter()
    for i, pag in enumerate(doc):
        for info in pag.get_image_info():
            r = fitz.Rect(info["bbox"]) & pag.rect
            if r.width < 45 or r.height < 35 or r.width * r.height > .8 * pag.rect.get_area(): continue
            if r in caixas[i]: continue  # a mesma imagem desenhada mais de uma vez
            caixas[i].append(r); vistas[tuple(round(v / 4) for v in r)] += 1
    grupos = collections.defaultdict(list)
    for q in lista:
        if q["enunciado"]: grupos[norma(q["enunciado"])[:90]].append(q)
    marcos = []  # (página, x, y, números)
    def marca(q, texto, numeros, voltas=2):
        for i in range(q["pagina"] - 1, max(-1, q["pagina"] - 1 - voltas), -1):
            rs = procura(doc[i], texto)
            if rs: marcos.append((i, rs[0].x0, rs[0].y0, numeros)); return
    for g in grupos.values():
        # Mesma abertura em questões distantes ("Observe a imagem a seguir") não é caso comum.
        juntas = len(g) > 1 and all(b["numero"] - a["numero"] == 1 for a, b in zip(g, g[1:]))
        for q in g:
            i = q["pagina"] - 1
            if juntas:
                marca(q, q["enunciado"].strip().split("\n\n")[-1] if "\n\n" in q["enunciado"].strip() else q["enunciado"][-45:], [q["numero"]], 1)
            else:
                rs = next((r for alvo in (f"QUESTÃO {q['numero']:02d}", f"QUESTÃO {q['numero']}") if (r := doc[i].search_for(alvo))), None) or procura(doc[i], q["enunciado"])
                # abertura repetida na mesma página: a ordem das questões diz qual é qual
                iguais = [x["numero"] for x in g if x["pagina"] == q["pagina"]]
                if rs:
                    meio = doc[i].rect.width / 2
                    rs = sorted(rs, key=lambda r: (r.x0 > meio - 20, r.y0))
                    r = rs[min(iguais.index(q["numero"]), len(rs) - 1)] if len(rs) == len(iguais) else rs[0]
                    marcos.append((i, r.x0, r.y0, [q["numero"]]))
        if juntas: marca(g[0], g[0]["enunciado"], [q["numero"] for q in g])
    # Prova geral: as questões que ficaram de fora também marcam onde começam, para não emprestar a imagem delas.
    tem, achou = {q["numero"] for q in lista}, 0
    if any(b - a > 1 for a, b in zip(sorted(tem), sorted(tem)[1:])):
        for i, pag in enumerate(doc):
            ws = pag.get_text("words")
            for a, b in zip(ws, ws[1:]):
                if re.fullmatch(r"quest[ãa]o", a[4], re.I) and (m := re.fullmatch(r"(\d{1,3})[.:)]?", b[4])) and abs(a[1] - b[1]) < 6:
                    achou += 1
                    if int(m[1]) not in tem: marcos.append((i, a[0], a[1], []))
        if not achou: marcos.append((-1, 0, 0, []))
    solta = any(m[0] == -1 for m in marcos)  # sem cabeçalho para guiar: só com o texto pedindo a figura
    marcos = [m for m in marcos if m[0] >= 0]
    pede = {q["numero"] for q in lista if CITA.search(q["enunciado"] or "") or APONTA.search(q["enunciado"] or "")}
    duas = sum(x > doc[p].rect.width / 2 - 20 for p, x, _, _ in marcos) > len(marcos) * .15
    col = lambda p, x: 1 if duas and x > doc[p].rect.width / 2 - 20 else 0
    marcos = sorted((p, col(p, x), y, n) for p, x, y, n in marcos)
    dono = collections.defaultdict(list)
    for i, rs in sorted(caixas.items()):
        for r in sorted(rs, key=lambda r: (col(i, r.x0), round(r.y0 / 12), r.x0)):
            if vistas[tuple(round(v / 4) for v in r)] > 2 or (r.y1 < 95 and i < 1): continue
            antes = [m for m in marcos if m[:3] <= (i, col(i, r.x0), r.y0 + 3)]
            if antes and i - antes[-1][0] <= 1:
                for n in antes[-1][3]:
                    if not solta or n in pede: dono[n].append((i, r))
    # Figura ao lado do texto começa antes da questão e cai na anterior: se só a seguinte pede figura, é dela.
    onde = {q["numero"]: q["pagina"] - 1 for q in lista}
    for n in sorted(pede):
        if n in dono or n - 1 not in dono or n - 1 in pede: continue
        if all(i == onde[n] for i, _ in dono[n - 1]): dono[n] = dono.pop(n - 1)
    return doc, dono

def recorta(doc, partes, destino):
    """Junta as imagens da questão. Pedaços colados viram um só; os demais ficam empilhados (mais de quatro, em duas colunas), com a legenda dada ou a que estiver logo em cima."""
    blocos = []
    for i, r, *nome in partes:
        for b in blocos:
            if not nome and b[0] == i and (b[1] + (-12, -12, 12, 12)).intersects(r): b[1] |= r; break
        else: blocos.append([i, fitz.Rect(r), nome[0] if nome else None])
    if len(blocos) == 1:
        i, r, _ = blocos[0]; r = (r + (-4, -1, 4, 4)) & doc[i].rect; z = min(3, 1000 / r.width)
        doc[i].get_pixmap(matrix=fitz.Matrix(z, z), clip=r, colorspace=fitz.csRGB).save(destino); return
    for b in blocos:
        if b[2] is None:
            linhas = [t.strip() for t in doc[b[0]].get_textbox(b[1] + (-30, -20, 30, -b[1].height)).split("\n") if t.strip()]
            b[2] = linhas[-1] if len(linhas) == 1 and len(linhas[0]) < 48 and re.match(r"(imag|figura|foto|\(?[A-E1-9I]\)?\.?$)", linhas[0], re.I) else ""
    colunas = 2 if len(blocos) > 4 else 1
    comum = sorted(r.width for _, r, _ in blocos)[len(blocos) // 2]
    largo = lambda r: colunas == 2 and r.width > 1.5 * comum
    L = max(r.width for _, r, _ in blocos if not largo(r)) + 12; L = max(L, max(r.width for _, r, _ in blocos) / colunas + 6)
    pos, y, c, h = [], 2, 0, 0
    for _, r, t in blocos:
        if c == colunas or (c and largo(r)): y += h + 8; c = h = 0
        pos.append((c * L, y, L * colunas if largo(r) else L)); h = max(h, r.height + (15 if t else 0)); c += colunas if largo(r) else 1
    y += h + 8
    folha = fitz.open(); pag = folha.new_page(width=L * colunas, height=y)
    for (i, r, t), (x, yy, larg) in zip(blocos, pos):
        if t: pag.insert_text((x + 6, yy + 11), t, fontsize=12, fontname="hebo"); yy += 15
        xx = x + (larg - r.width) / 2
        pag.insert_image(fitz.Rect(xx, yy, xx + r.width, yy + r.height), pixmap=doc[i].get_pixmap(dpi=200, clip=r))
    z = min(3, 1000 / pag.rect.width, 1600 / pag.rect.height); pag.get_pixmap(matrix=fitz.Matrix(z, z)).save(destino)

def monta(doc, pagina, caixas, letras, destino):
    """Junta recortes separados numa figura só; com letras, escreve A, B, C, D ao lado de cada um."""
    rs = [fitz.Rect(c) for c in caixas]
    lado = len(rs) > 1 and not letras and abs(rs[0].y0 - rs[1].y0) < 5
    if letras: cel = [(j % 2, j // 2) for j in range(len(rs))]
    else: cel = [(j, 0) if lado else (0, j) for j in range(len(rs))]
    L, A, topo = max(r.width for r in rs) + 8, max(r.height for r in rs) + 8, 18 if letras else 0
    folha = fitz.open(); pag = folha.new_page(width=L * (max(c for c, _ in cel) + 1), height=(A + topo) * (max(l for _, l in cel) + 1))
    for j, (r, (c, l)) in enumerate(zip(rs, cel)):
        x, y = c * L + (L - r.width) / 2, l * (A + topo) + topo + (A - r.height) / 2
        if letras: pag.insert_text((c * L + 6, l * (A + topo) + 14), letras[j], fontsize=14, fontname="hebo")
        pag.insert_image(fitz.Rect(x, y, x + r.width, y + r.height), pixmap=doc[pagina - 1].get_pixmap(dpi=216, clip=r))
    z = min(3, 1000 / pag.rect.width); pag.get_pixmap(matrix=fitz.Matrix(z, z)).save(destino)

vistos, fora, semFigura, total = {}, collections.Counter(), [], 0
def publicadas(pid):
    r = subprocess.run(["git", "show", f"origin/main:public/provas/{pid}.json"], capture_output=True)
    return {q["numero"] for q in json.loads(r.stdout)} if r.returncode == 0 else set()
antigas = {p["id"]: publicadas(p["id"]) for p in externas}
chave = lambda q: norma(limpo(q["enunciado"] or "") + "".join(limpo(q["alternativas"][k] or "") for k in sorted(q["alternativas"])))  # já com as letras que a leitura perdeu
for p in externas:
    for velha in (SAIDA / "figuras").glob(p["id"] + "-*.png"): velha.unlink()
if SO:
    for c in catalogo:
        if c["id"] in SO or c["tipo"] == "discursiva": continue
        for q in ler(SAIDA / (c["id"] + ".json")):
            if q.get("enunciado"): vistos.setdefault(norma(q["enunciado"] + "".join(q.get("alternativas") or [])), (c["id"], q["numero"]))
for p in externas:  # quem já está no site fica onde está, para não perder o histórico do aluno
    for q in brutas[p["id"]]:
        if q["numero"] in antigas[p["id"]]: vistos.setdefault(chave(q), (p["id"], q["numero"]))
for p in externas:
    pid, lista, sai = p["id"], brutas[p["id"]], []
    doc, dono = figuras(pid, lista)
    ultimo = {}
    for q in lista:
        n, k = q["numero"], chave(q)
        if q["anulada"] or not q["gabarito"]: fora["anulada"] += 1; continue
        if (pid, n) in SEM_IMAGEM: fora["imagem retirada pela banca"] += 1; continue
        distinta = any("Não unir" in x for x in q["pendencias"])
        if not distinta and n not in antigas[pid] and vistos.setdefault(k, (pid, n)) != (pid, n): fora["repetida em outro caderno"] += 1; continue
        letras = sorted(q["alternativas"])
        if not q["enunciado"] or ((pid, n) not in ALTERNATIVAS_EM_IMAGEM and not all(q["alternativas"].values())): fora["texto incompleto"] += 1; print("  incompleta", pid, n); continue
        final = {**q["alternativas"], **ALTERNATIVAS.get(f"{pid}:{n}", {})}  # já com a correção feita pelo original
        if (pid, n) not in ALTERNATIVAS_EM_IMAGEM and [" ".join(str(a).split()) for a in final.values()].count(" ".join(str(final[q["gabarito"]]).split())) > 1: fora["resposta em duas alternativas iguais"] += 1; print("  alternativas iguais", pid, n); continue
        assert letras == list("ABCDEF"[:len(letras)]) and q["gabarito"] in letras, (pid, n)
        alts = [limpo(RODAPE.sub("", q["alternativas"][l] or "")) or "Imagem " + l for l in letras]
        alts = [re.sub(r"(?:\s+(?:quest[ãa]o|- PEDIATRIA -))+$", "", a) for a in alts]  # começo da questão seguinte
        item = {"numero": n, "enunciado": limpo(q["enunciado"]), "alternativas": alts, "gabarito": q["gabarito"], "pagina": q["pagina"]}
        if (pid, n) in TROCAS:
            assert TROCAS[pid, n][0] in item["enunciado"]; item["enunciado"] = item["enunciado"].replace(*TROCAS[pid, n])
        item["enunciado"] = re.sub(r"\s*IMAGEM REMOVIDA NOS TERMOS DO\s+ESTATUTO DA CRIANÇA E DO\s+ADOLESCENTE\.?", "", item["enunciado"])
        item["enunciado"] = ENUNCIADOS.get(f"{pid}:{n}", item["enunciado"])
        for letra, certo in ALTERNATIVAS.get(f"{pid}:{n}", {}).items(): alts[letras.index(letra)] = certo
        item["enunciado"] = TABELA_VAZIA.sub("", item["enunciado"])
        contexto = norma(q["enunciado"])[:90]
        # Depois da última questão costumam vir logotipos e a folha de rascunho.
        if q is lista[-1] and SO and n in dono and not CITA.search(q["enunciado"]) and not APONTA.search(q["enunciado"]): del dono[n]
        if (pid, n) in FIXAS:
            if FIXAS[pid, n]:
                nome = f"{pid}-{n:03d}.png"; f = FIXAS[pid, n]; (recorta(doc, [(a - 1, *b) for a, *b in f], SAIDA / "figuras" / nome) if isinstance(f, list) else monta(doc, *f, SAIDA / "figuras" / nome)); item["imagem"] = "figuras/" + nome
            ultimo = {}
        elif n in dono:
            nome = f"{pid}-{n:03d}.png"; recorta(doc, dono[n], SAIDA / "figuras" / nome); item["imagem"] = "figuras/" + nome; ultimo = {"c": contexto, "f": item["imagem"]}
        elif ultimo.get("c") == contexto: item["imagem"] = ultimo["f"]
        elif CITA.search(q["enunciado"]):
            if SO and APONTA.search(q["enunciado"]) and n not in antigas[pid] and (pid, n) not in SEM_FIGURA_MESMO: fora["figura a conferir"] += 1; semFigura.append(f"{pid}:{n} p{q['pagina']} SEGURA | {item['enunciado'][-300:]!r}"); continue
            semFigura.append(f"{pid}:{n} p{q['pagina']} {CITA.search(q['enunciado']).group(0)} | {item['enunciado'][-110:]}")
        sai.append(item)
        tema, sub = TEMAS.get(f"{pid}:{n}", ("Sem classificação", "Sem subtema"))
        temas[f"{pid}:{n}"] = {"area": "Pediatria", "tema": tema, "subtema": sub}
    faltou = antigas[pid] - {q["numero"] for q in sai}
    if faltou: print("ATENÇÃO, saiu do site:", pid, sorted(faltou))
    (SAIDA / (pid + ".json")).write_text(json.dumps(sai, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="")
    reg = next((c for c in catalogo if c["id"] == pid), None)
    if not reg: reg = {**p, "tipo": "externa", "total": 0, "corrigidas": 0, "fonte": lista[0]["fonte"]}; catalogo.append(reg)
    if not sai: catalogo.remove(reg); (SAIDA / (pid + ".json")).unlink(); print("vazia", pid); continue
    if (novo := next((x for x in NOVAS if x["id"] == pid), None)): reg["nome"] = novo["nome"]
    if any(q.get("gabarito_preliminar") for q in lista): reg["preliminar"] = True
    reg["total"] = reg["corrigidas"] = len(sai); total += len(sai)
    print(pid, len(sai), "figuras", sum("imagem" in q for q in sai))
for nome, dado in (("catalogo", catalogo), ("temas", temas)):
    (SAIDA / (nome + ".json")).write_text(json.dumps(dado, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="")
print("total", total, dict(fora)); semFigura = [x for x in semFigura if "SEGURA" in x]; print("apontam figura e ficaram sem:", len(semFigura)); print("\n".join(semFigura))

# Paleta de 256 cores e largura de até 800: a figura continua legível e pesa bem menos no celular.
from concurrent.futures import ThreadPoolExecutor
def reduz(p):
    t = p.with_suffix(".tmp.png")
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(p), "-vf", "scale='min(800,iw)':-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=sierra2_4a", str(t)])
    if r.returncode == 0 and t.stat().st_size < p.stat().st_size: t.replace(p)
    else: t.unlink(missing_ok=True)
with ThreadPoolExecutor(4) as fila: list(fila.map(reduz, [f for p in externas for f in (SAIDA / "figuras").glob(p["id"] + "-*.png")]))
