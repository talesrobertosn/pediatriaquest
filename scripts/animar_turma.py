"""Monta folhas WebP com pivôs em coordenadas da pintura. Requer Pillow e numpy.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageChops, ImageFilter

arte = Path(__file__).resolve().parents[1] / 'src/arte'
destino = arte / 'animada'
investiga = arte/"investiga"
mapas = {}


def abrir(pasta, nome, largura):
    a = Image.open(pasta/(nome+'.webp')).convert('RGBA')
    return a.resize((largura, round(largura*a.height/a.width)), Image.Resampling.LANCZOS)


def recorte(a, m):
    b = a.copy()
    b.putalpha(ImageChops.multiply(a.getchannel('A'), m))
    return b


def salvar(nome, pecas, lado, qualidade=86):
    # Empacotamento em prateleiras. A ordem no JSON também é a ordem de pintura.
    largura = lado*2
    x = y = altura = 8
    caixas = {}
    def altura_peca(item):
        _, topo, _, fundo = item[1][0].getbbox()
        return fundo - topo

    for chave,(a,px,py) in sorted(pecas.items(),key=altura_peca,reverse=True):
        l,t,r,b = a.getbbox()
        w,h = r-l,b-t
        if x+w+8>largura:
            x,y,altura = 8,altura+8,0
        caixas[chave] = [l,t,w,h,px,py,x,y]
        altura = max(altura,y+h+8)
        x += w+16
    folha = Image.new('RGBA',(largura,altura))
    for chave,(a,*_) in pecas.items():
        folha.paste(a.crop(a.getbbox()),tuple(caixas[chave][-2:]))
    folha.save(destino/(nome+'.webp'),quality=qualidade,method=4)
    mapas[nome] = dict(lado=lado,altura=altura,pecas={k:caixas[k] for k in pecas})


# Os pontos seguem os estudos de 400 e 240. Pintar em dobro e resolver a
# cobertura em subpixels antes de comprimir evita dentes nas linhas diagonais.
S = 2


def curva(inicio, *trechos):
    pontos = [inicio]
    for x1,y1,x2,y2,x3,y3 in trechos:
        x0,y0 = pontos[-1]
        for i in range(1,33):
            t = i/32
            u = 1-t
            pontos.append((u**3*x0+3*t*u*u*x1+3*t*t*u*x2+t**3*x3,
                           u**3*y0+3*t*u*u*y1+3*t*t*u*y2+t**3*y3))
    return pontos


def escala(pontos, fator=S):
    return [(round(x*fator),round(y*fator)) for x,y in pontos]


def mascara(a, pontos, suave=.35):
    m = Image.new('L',(2*a.width,2*a.height))
    ImageDraw.Draw(m).polygon(escala(pontos,2*S),255)
    m = m.resize(a.size,Image.Resampling.LANCZOS)
    return m.filter(ImageFilter.GaussianBlur(suave*S))


def suavizar(a,raio):
    # Filtrar com alfa pré-multiplicado evita uma auréola escura na pele.
    return a.convert('RGBa').filter(ImageFilter.GaussianBlur(raio*S)).convert('RGBA')


def encaixe(a,pontos,folga=4,suave=.6):
    # A zona partilhada conserva o pigmento e o alfa da pintura nos dois
    # lados do pivô. Fora da articulação o corte percorre o espaço vazio.
    m = mascara(a,pontos,suave)
    fundo = np.asarray(ImageChops.invert(m))
    # Dilatação separável, só durante a montagem das folhas.
    for eixo in (0,1):
        borda = folga*S
        pad = [(0,0),(0,0)]
        pad[eixo] = (borda,borda)
        faixa = np.pad(fundo,pad,mode='edge').swapaxes(eixo,0)
        n = fundo.shape[eixo]
        fundo = np.maximum.reduce([faixa[i:i+n] for i in range(2*borda+1)]).swapaxes(eixo,0)
    fundo = Image.fromarray(fundo)
    return recorte(a,fundo),recorte(a,m)


def limpar(a):
    # O resto de uma linha do membro vizinho não acompanha a articulação.
    alfa = a.getchannel('A')
    miolo = alfa.filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(9))
    a.putalpha(ImageChops.darker(alfa,miolo))
    return a


def pintar(a,pontos,cor,linha=None,esp=3):
    d = ImageDraw.Draw(a)
    if cor:
        d.polygon(escala(pontos),cor)
    if linha:
        d.line(escala(pontos),linha,round(S*esp),joint='curve')


def grao(a,forca=3):
    p = np.array(a)
    po = np.random.default_rng(63).normal(0,forca,(*p.shape[:2],1))
    p[:,:,:3] = np.clip(p[:,:,:3]+po,0,255)
    return Image.fromarray(p)


def guardar(nome,p,lado=400):
    salvar(nome,{k:(a,x*S,y*S) for k,(a,x,y) in p.items()},lado*S,88)


def palpebras(a,olhos,perfil=None):
    b = Image.new('RGBA',a.size)
    for x,y,w,h,angulo,pele in olhos:
        # Pincelada opaca. A transição fica só na periferia, fora da íris.
        w += 1 if w<12 else 2
        h += 2
        tira = Image.new('RGBA',(w*4*S,h*4*S))
        d = ImageDraw.Draw(tira)
        d.ellipse((w*S,h*S,3*w*S,3*h*S),pele)
        tira = suavizar(tira,1.05)
        arco = curva((1.18*w,1.92*h),(1.46*w,2.38*h,2.55*w,2.43*h,2.82*w,1.88*h),
                     (2.57*w,2.18*h,1.6*w,2.23*h,1.18*w,1.92*h))
        pintar(tira,arco,'#48261b','#48261b',.85)
        tira = suavizar(tira,.48).rotate(angulo,Image.Resampling.BICUBIC)
        b.alpha_composite(tira,(round((x-2*w)*S),round((y-2*h)*S)))
    # Manter a haste dos óculos e o perfil na frente da pálpebra.
    if perfil:
        b = recorte(b,mascara(a,perfil,.4))
    return grao(b)


def paginas(a):
    quadros = {}
    for i,(x,y,dx,dy) in enumerate([(333,210,7,17),(324,201,13,19),(309,195,20,22),
            (284,196,25,22),(254,206,30,17),(228,214,27,9),(199,218,25,6),
            (167,220,-5,13),(135,226,11,12),(114,240,5,8)]):
        b = Image.new('RGBA',a.size)
        def arco(f):
            r,t = x+dx*f,y+dy*f
            return curva((233,278),(233+(r-233)*.18,253+11*f,
                          r+(233-r)*.33,t+4+8*f,r,t))
        forma = arco(0)+arco(1)[::-1]
        pintar(b,forma,'#ffe5b8','#65402b',2.6)
        pintar(b,arco(.63)[8:30],None,'#e7b47a',1.4)
        pintar(b,arco(.28)[10:32],None,'#fff2cc',1.6)
        quadros['folha'+str(i)] = suavizar(grao(b,5),.48),233,279
    return quadros


def pepe(a):
    # Recriar a parte do macacão escondida pela mão e pelas rodas.
    # Os pontos de contato seguem a perna, a sola do pé e a costura da roupa.
    carro = curva((141,347),(141,341,143,337,148,334),(154,311,155,300,178,301),
        (178,288,196,288,198,301),(240,301,245,296,245,325),(245,340,247,353,239,365),
        (236,392,210,387,207,373),(198,373,197,373,190,373),(182,391,158,386,158,373),
        (140,371,138,363,141,347))
    obj = recorte(a,mascara(a,carro,.48))
    corpo = recorte(a,ImageChops.invert(mascara(a,carro)))
    # A meia continua sob o para-choque, mesmo no recuo.
    meia = Image.new('RGBA',a.size)
    meia.paste(a.crop((124*S,315*S,152*S,366*S)),(135*S,315*S))
    corpo = Image.composite(meia,corpo,mascara(a,[(145,339),(156,317),(161,326),(161,365),(141,366)],.8))
    roupa = Image.new('RGBA',a.size)
    castanho = '#47261d'
    assento = curva((142,354),(145,331,157,297,174,299),(181,282,221,295,239,298),
                    (250,301,251,314,246,335),(244,348,242,362,234,366),
                    (211,370,178,370,149,365))
    pintar(roupa,assento,'#38736b')
    pintar(roupa,assento[96:],None,castanho,4)
    pintar(roupa,curva((238,364),(243,340,246,321,262,314)),None,'#38271f',3)
    pintar(roupa,curva((220,326),(229,314,241,307,254,306)),None,'#56958a',4)
    pintar(roupa,curva((217,354),(231,347,238,339,242,326)),None,'#2b5b58',3)
    manga = curva((196,245),(211,240,239,235,252,248),(263,255,267,271,261,285),
                  (253,299,236,305,216,300))
    pintar(roupa,manga,'#44897e')
    pintar(roupa,manga[32:65],None,castanho,3.6)
    pintar(roupa,curva((202,249),(218,247,239,237,249,249),(236,259,221,265,202,264)),'#36756e')
    pintar(roupa,curva((202,271),(219,271,233,257,236,250)),None,'#254542',2.6)
    # A bochecha encontra a orelha na mesma tangente do queixo original.
    queixo = curva((182,250),(220,253,243,247,254,234),(258,245,265,250,274,249))
    face = [(190,213),(223,202),(251,211),(254,232)]+queixo[32::-1]
    pintar(roupa,curva((179,251),(190,248,224,246,224,256),(215,268,184,266,179,251)),'#ac6040')
    pintar(roupa,face,'#f6ac77')
    pintar(roupa,curva((225,249),(241,243,248,237,254,226),(255,234,250,244,225,249)),'#dc8158')
    pintar(roupa,queixo,None,castanho,3.4)
    pintar(roupa,curva((178,251),(188,269,213,267,223,259)),None,'#4d2b21',2.5)
    d = ImageDraw.Draw(roupa)
    d.ellipse((206*S,205*S,236*S,228*S),'#f38d66')
    roupa = recorte(roupa,mascara(a,[(191,229),(219,208),(252,219),(257,230),(277,243),
                       (277,249),(258,249),(262,296),(256,339),(230,380),(120,379),
                       (120,294),(171,281),(180,260)],1.5))
    # O botão dourado fica à frente da costura.
    botao = Image.new('L',a.size)
    ImageDraw.Draw(botao).ellipse((185*S,272*S,209*S,296*S),255)
    roupa = recorte(roupa,ImageChops.invert(botao.filter(ImageFilter.GaussianBlur(1))))
    corpo.alpha_composite(suavizar(grao(roupa,6),.68))
    # O antebraço acompanha o teto. Dedos curvados sobre a borda da ambulância.
    mao = Image.new('RGBA',a.size)
    manga = curva((223,260),(229,242,254,246,257,265),(260,277,251,292,240,300),
        (236,305,229,308,223,306),(218,308,214,307,212,305),(204,306,202,299,207,294),
        (211,290,216,289,221,289),(225,279,220,272,223,260))
    pintar(mao,manga,'#f8ac73',castanho,3.6)
    pintar(mao,curva((225,264),(228,251,241,247,249,256),(236,253,229,260,225,269)),'#ffcf92')
    pintar(mao,curva((253,259),(263,277,244,299,230,304),(242,293,253,277,253,259)),'#db8056')
    for x,y in [(212,305),(221,306)]:
        pintar(mao,curva((x,y),(x-1,y-4,x+2,y-8,x+5,y-9)),None,'#854631',1.8)
    pintar(mao,curva((220,289),(225,288,230,290,233,292)),None,'#a05339',1.9)
    mao = suavizar(grao(mao,6),.68)
    corpo,cab = encaixe(corpo,[(0,0),(400,0),(400,260),(269,258),(247,251),(200,259),
                             (164,253),(100,258),(0,256)],7,2)
    return dict(corpo=(corpo,200,385),cabeca=(cab,194,250),
        boca=(recorte(a,mascara(a,[(157,188),(202,193),(201,232),(157,232)],1)),180,199),
        objeto=(obj,185,382),braco=(mao,239,255))


def leitura():
    a = abrir(arte/'turma','leitura-gigi-1',400*S)
    corpo,cab = encaixe(a,[(0,0),(400,0),(400,195),(291,203),(251,234),(198,235),
                            (177,233),(117,217),(0,217)],5,1)
    corpo,rabo = encaixe(corpo,[(0,255),(82,255),(77,306),(75,322),(70,337),(68,355),(75,376),(0,376)],3)
    corpo = limpar(corpo)
    cab,orelha = encaixe(cab,[(0,0),(147,0),(162,74),(161,105),(143,117),(0,125)],4,1)
    guardar('gigi',dict(cauda=(rabo,70,354),corpo=(corpo,200,385),cabeca=(cab,162,224),
        orelha=(orelha,152,99),boca=(recorte(a,mascara(a,[(233,187),(271,193),(269,218),(233,218)],1)),250,195),
        olhos=(palpebras(a,[(217,159,23,23,0,'#fac27c'),(279,160,11,20,0,'#edaa69')]),215,163),
        **paginas(a)))
    guardar('pepe',pepe(abrir(arte/'turma','leitura-pepe-1',400*S)))

    a = abrir(arte/'turma','leitura-tata-1',400*S)
    # Prolongar o travesseiro com a mesma trama que aparece sob o focinho.
    linha = curva((77,305),(80,310,77,316,82,321),(83,337,104,339,119,339),
                  (132,339,141,333,154,333))
    pol = [(0,0),(210,0),(224,220),(221,284),(208,310),(182,317),(166,317),(157,320),(154,324),
           *linha[::-1],(0,305)]
    base,cab = encaixe(a,pol,6,1)
    # Limpar o fundo até a aba e reconstruir a superfície sob o nariz.
    base = Image.composite(recorte(a,ImageChops.invert(mascara(a,pol))),base,
                           mascara(a,[(0,210),(124,210),(155,300),(147,355),(0,355)],3))
    apoio = Image.new('RGBA',a.size)
    apoio.paste(a.crop((70*S,342*S,161*S,380*S)),(70*S,308*S))
    pintar(apoio,curva((77,310),(86,308,96,308,106,311)),None,'#723f22',3)
    base = Image.composite(apoio,base,mascara(a,[(73,311),(132,314),(149,326),
                             (139,339),(90,345),(73,332)],1.6))
    # O apoio passa por baixo da pata, sem cobrir os dedos.
    tecido = Image.new('RGBA',a.size)
    tecido.paste(a.crop((118*S,351*S,184*S,381*S)),(118*S,312*S))
    tecido = recorte(tecido,mascara(a,[(122,314),(181,314),(181,337),(122,337)],1))
    base = Image.alpha_composite(tecido,base)
    cab,orelha = encaixe(cab,[(125,130),(208,138),(227,224),(190,211),(151,197)],4,1)
    cab = recorte(cab,mascara(a,[(0,0),(400,0),(400,291),(194,313),(166,314),
                            (155,318),(151,330),(135,348),(0,350)],1.2))
    base,cauda = encaixe(base,[(215,352),(214,320),(309,312),(349,267),(363,306),
                              (340,343),(292,355)],5,1)
    guardar('tata',dict(corpo=(base,222,336),cauda=(cauda,337,304),cabeca=(cab,199,303),
        orelha=(orelha,153,193),nariz=(recorte(cab,mascara(a,[(81,313),(108,309),(113,334),(81,337)],1)),97,326)))


def gestos():
    # O gesto de pensar leva junto a mão apoiada no queixo. Na festa o
    # troféu sobe com os dois braços, sem separar os dedos das alças.
    dados = {
        'gigi': ([(134,151),(150,143),(161,133),(170,122),(178,109),(205,107),(208,165),(149,182)],(144,164),
            [(120,102,14,15,0,'#fac17b'),(160,92,8,13,14,'#ecaa69')],
            [(136,101,15,15,0,'#fac17b'),(173,85,9,13,23,'#edac70')]),
        'pepe': ([(33,93),(61,102),*curva((62,105),(69,102,73,108,77,115),(82,111,90,115,86,127)),
                  (99,138),(99,158),(84,166),(39,161)],(87,150),
            [(101,92,15,16,0,'#f8b17c'),(155,101,15,16,0,'#f7ac78')],
            [(106,95,16,16,0,'#f8b17c'),(155,81,13,16,20,'#f7ac78')]),
        'tata': ([(0,113),(28,120),(37,123),(49,133),(53,142),(72,157),(75,178),(58,192),(0,184)],(66,164),
            [(51,86,9,12,-31,'#f7bc84'),(100,106,15,16,-20,'#f8b87e')],
            [(51,77,10,13,-36,'#f7bc84'),(95,95,16,17,-23,'#f7ba81')])
    }
    for quem,(pol,(x,y),aceno,pensa) in dados.items():
        a = abrir(arte/'turma','aceno-'+quem,240*S)
        corpo,mao = encaixe(a,pol,4)
        contato = mascara(a,[(x-16,y-12),(x+16,y-12),(x+16,y+18),(x-16,y+18)],2)
        corpo = Image.composite(corpo,recorte(a,ImageChops.invert(mascara(a,pol))),contato)
        fundo = Image.new('RGBA',a.size)
        if quem=='pepe':
            borda = curva((64,102),(65,113,72,115,77,121),(82,127,88,130,95,134))
            pintar(fundo,borda+[(93,124),(85,114),(75,110),(70,103)],'#f8ad76')
            pintar(fundo,borda,None,'#582d21',2)
            pintar(mao,curva((60,109),(65,101,72,107,77,117)),None,'#55281c',2.2)
        if quem=='tata':
            pintar(fundo,curva((31,116),(38,125,49,134,58,139)),None,'#492820',2.3)
            mao = recorte(mao,mascara(a,[(0,110),(35,122),(46,132),(54,144),(71,157),(84,198),(0,200)],.4))
            pintar(mao,curva((33,125),(39,121,43,128,48,132),(51,136,51,141,58,146)),None,'#492820',2.4)
        if quem=='gigi':
            pintar(fundo,curva((155,135),(164,130,171,122,173,116)),None,'#4e2a17',2.2)
            pintar(mao,curva((153,142),(167,131,169,118,179,116)),None,'#532819',2.4)
        limpar(corpo)
        limpar(mao)
        corpo.alpha_composite(suavizar(fundo,.5))
        if quem=='tata':
            # O braço se afasta do queixo. Fechar os dois contornos que
            # dividiam a mesma pincelada na ilustração de referência.
            junta = Image.new('RGBA',a.size)
            pintar(junta,curva((51,135),(61,141,67,143,70,144),(71,152,71,154,71,162)),
                   '#693627','#482520',2)
            corpo.alpha_composite(suavizar(junta,.46))
            borda = curva((40,126),(46,128,50,133,53,140),(58,147,68,150,71,158))
            pintar(mao,borda+[(65,162),(53,149),(44,134)],'#af6241')
            pintar(mao,borda,None,'#492820',2.3)
        mao = suavizar(mao,.49)
        guardar(quem+'-aceno',dict(corpo=(corpo,119,225),braco=(mao,x,y),
                                   olhos=(palpebras(a,aceno),110,96)),240)
        for pose,nome,peca,h in [('pensa','pensando','cabeca',145),('comemora','festa','trofeu',189)]:
            a = abrir(arte/'turma',nome+'-'+quem,240*S)
            if pose=='comemora':
                h = 197
            corpo,movel = encaixe(a,[(0,0),(240,0),(240,h),(0,h)],10,3)
            p = {'corpo':(corpo,119,225),peca:(movel,120,h)}
            if pose=='pensa':
                perfil = [(0,0),(157,0),(169,68),(178,81),(184,97),(181,105),(140,131),(0,135)]
                p['olhos'] = palpebras(a,pensa,perfil if quem=='gigi' else None),110,96
            guardar(quem+'-'+pose,p,240)


def investigar():
    for pose,pol,x,y in [
        ('aponta',[(215,216),(243,189),(262,174),(275,161),(283,140),(321,118),(350,229),(232,249)],227,231),
        ('lupa',[(192,298),(191,265),(213,241),(237,217),*curva((238,209),(237,185,254,161,283,146)),(303,122),(399,125),(399,294)],218,253),
        ('comemora',[(229,225),(250,198),(270,180),(277,163),(281,145),(294,129),(337,135),(337,224),(241,257)],237,237)]:
        a = abrir(investiga,'gigi-'+pose,400*S)
        def ombro(imagem,pol,px,py):
            base,parte = encaixe(imagem,pol,5,.55)
            area = mascara(a,[(px-26,py-20),(px+26,py-20),(px+26,py+32),(px-26,py+32)],2)
            return limpar(Image.composite(base,recorte(imagem,ImageChops.invert(mascara(a,pol))),area)),limpar(parte)
        corpo,braco = ombro(a,pol,x,y)
        if pose=='lupa':
            # A armação e o maxilar continuam atrás do aro da lupa.
            aro = Image.new('RGBA',a.size)
            borda = curva((240,201),(241,180,265,153,291,143))
            braco = recorte(braco,mascara(a,[(0,400),(0,224),(235,214),*borda,(322,109),(400,109),(400,400)],.4))
            pintar(aro,borda,None,'#774321',2.7)
            braco.alpha_composite(suavizar(aro,.48))
            rosto = Image.new('RGBA',a.size)
            perfil = curva((220,199),(242,196,252,183,257,161))
            corpo = recorte(corpo,mascara(a,[(0,0),(400,0),(400,113),(282,144),(269,164),
                                          (255,174),(237,193),(227,199),(217,204),(240,221),(281,400),(0,400)],.35))
            pintar(rosto,perfil+[(247,176),(238,192)],'#ffdbaf')
            pintar(rosto,perfil,None,'#633223',3)
            pintar(rosto,curva((249,174),(267,182,282,161,282,145)),None,'#653523',3)
            corpo.alpha_composite(suavizar(rosto,.44))
        p = {}
        if pose=='comemora':
            corpo,outro = ombro(corpo,[(179,223),(147,183),(128,169),(124,151),(111,133),
                                       (51,130),(50,222),(157,256)],169,236)
            p['outro'] = outro,169,236
        p.update(corpo=(corpo,173,422),braco=(braco,x,y))
        guardar('investiga-'+pose,p)


def ambientes():
    # Coordenadas dos estudos com 900 px de largura (354 no quarto vertical).
    # A mesma pintura reduzida alimenta o fundo e os recortes.
    fundos = arte/'cenarios'
    fundos.mkdir(exist_ok=True)
    for cena, pasta, largura in [
        ('quarto','turma/',1024), ('celular','casa/celular-',432),
        ('quintal','casa/quintal-',1152), ('patio','casa/quintal-',600)
    ]:
        vertical = cena == 'celular'
        fora = cena in ('quintal','patio')
        escala = largura / (354 if vertical else 900)
        for tema in ('dia','noite'):
            nome = cena+'-'+tema
            noite = tema == 'noite'
            caminho = fundos/(nome+'.webp')
            abrir(arte,pasta+tema,largura).convert('RGB').save(caminho,quality=75,method=6)
            a = Image.open(caminho).convert('RGBA')
            pecas = {}

            def parte(chave, pontos, borda, ganho=1):
                pontos = [(round(x*escala),round(y*escala)) for x,y in pontos]
                mascara = Image.new('L',a.size)
                ImageDraw.Draw(mascara).polygon(pontos,255)
                # Só a cobertura da borda varia. Preserva cada pincelada.
                mascara = mascara.filter(ImageFilter.GaussianBlur(borda*escala))
                if chave.startswith('estrela'):
                    # Isola a tinta da estrela, sem clarear o azul do céu ou da parede.
                    limite = 26 if fora else 85
                    tinta = a.getchannel('R').point(lambda v: max(0,min(255,(v-limite)*10)))
                    mascara = ImageChops.multiply(mascara,tinta)
                trecho = recorte(a,mascara)
                if ganho != 1:
                    trecho = Image.merge('RGBA',[
                        canal.point(lambda v: min(255,v*ganho)) for canal in trecho.split()[:3]
                    ]+[mascara])
                l,t,r,_ = trecho.getbbox()
                pecas[chave] = trecho,(l+r)//2,t

            if fora:
                parte('folhas',[(318,4),(426,5),(437,49),(399,48),(389,90),(367,87),(331,51)],5)
                parte('ramo',[(256,89),(286,78),(328,101),(302,155),(258,140)],4)
                parte('nuvem',[(442,68),(479,54),(515,66),(515,84),(443,85)],3)
                if noite:
                    parte('luz',[(87,134),(168,125),(184,227),(169,264),(99,254),(74,208)],13,1.28)
                    for i,(x,y) in enumerate([(441,47),(614,64),(707,14)]):
                        parte('estrela'+str(i),[(x-2,y-2),(x+2,y-2),(x+2,y+2),(x-2,y+2)],1,2.8)
                else:
                    parte('sombra',[(321,237),(472,246),(655,261),(623,294),(337,288)],6)
                    parte('varal',[(123,113),(187,112),(168,162),(115,206),(80,226),(81,182)],6)
            else:
                if vertical:
                    parte('cortina',[(92,94),(107,98),(108,225),(91,226)],2)
                    parte('folhas',[(29,131),(73,144),(48,164),(29,179)],2)
                else:
                    parte('cortina',[(183,52),(211,56),(214,198),(201,203),(200,251),(182,252)],3)
                    parte('folhas',[(83,38),(116,42),(163,63),(140,97),(88,136),(75,119)],4)
                if noite:
                    parte('luz',[(141,214),(212,216),(207,289),(150,293)] if vertical else
                          [(387,187),(487,190),(502,272),(449,302),(382,282)],12,1.23)
                    parte('cordao',[(289,193),(309,194),(324,235),(285,225)] if vertical else
                          [(743,122),(773,121),(804,196),(721,191)],5,1.36)
                    estrelas = [(144,94),(132,114),(149,124),(165,105)] if vertical else [
                        (250,84),(277,68),(278,103),(333,83),(364,108)]
                    for i,(x,y) in enumerate(estrelas):
                        parte('estrela'+str(i),[(x-6,y-6),(x+6,y-6),(x+6,y+6),(x-6,y+6)],2,1.55)
                else:
                    parte('sombra',[(50,374),(174,360),(274,396),(176,425),(40,413)] if vertical else
                          [(199,412),(402,398),(597,418),(582,461),(202,454)],6)
                    # Um fragmento claro do miolo da lâmpada, com a própria silhueta.
                    x,y = (304,206) if vertical else (747,132)
                    parte('po',[(x-1,y),(x,y-2),(x+1,y-1),(x+1,y+1),(x-1,y+1)],.5,1.35)
            salvar(nome,pecas,largura,74)


ambientes()
if '--cenarios' in sys.argv:
    anterior = json.loads((destino/'pivos.json').read_text())
    mapas.update({k:v for k,v in anterior.items() if k not in mapas})
else:
    leitura()
    gestos()
    investigar()
(destino/'pivos.json').write_text(json.dumps(mapas,ensure_ascii=False,indent=1)+'\n')
