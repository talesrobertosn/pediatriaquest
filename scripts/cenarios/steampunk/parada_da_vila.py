#!/usr/bin/env python3
"""Estação do Vapor, na encosta do castelo. Pixel art original, em camadas.

Python com NumPy e Pillow. Os pincéis, a montagem em 3× e as sombras vêm
do acampamento. Os objetos interativos ficam fora da pintura.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(RAIZ / 'scripts'), str(RAIZ / 'scripts/cenarios')]
import gerar_cena_inicio as arte
import inicio_cais as cais

W, H, ESC = arte.W, arte.H, arte.ESC
X, Y = arte.XA, arte.YA
XX, YY = arte.GXa, arte.GYa
FOGO = (242, 151)
TRILHO = (277, 116, 482, 102)
CORUJA = [(301, 72), (224, 120), (347, 117)]
GATO = [{'x': 184, 'y': 150, 'pose': 'repouso'}, {'x': 256, 'y': 168, 'pose': 'sentado'},
        {'x': 296, 'y': 153, 'pose': 'observando'}]
MASCOTE = {'x': 257, 'y': 101, 'w': 45, 'h': 64}
CHAMINE, VALVULA, SINO = (344, 68), (333, 109), (305, 84)

CALCADA = arte.pal('#242523','#34332e','#46453b','#585448','#746b56','#94876a','#b6a783')
PAREDE = arte.pal('#262525','#39352e','#514438','#695641','#876e50','#a98a65','#c3a27a')
VIGA = arte.pal('#211810','#322417','#4c3824','#65482b','#87643a','#ad8752','#cda96a')
FERRO = arte.pal('#111715','#222925','#333b34','#4f594a','#6e7763','#909680','#b7b79c')
VERDE = arte.pal('#101f20','#182e28','#223e33','#315447','#486c54','#68876a','#91a587')
COBRE = arte.pal('#241c18','#422c22','#613e2b','#86553a','#a16d44','#c88e56','#e0b779')
LATAO = arte.pal('#2c2417','#4c3a23','#6d5531','#957443','#b39052','#d7b56e','#f0d592')
TELHA = arte.pal('#2b1d19','#3d241d','#512d23','#704331','#8d543a','#af724d','#c3885c')
MUSGO = arte.pal('#182218','#25301f','#38452b','#4e5e36','#687743','#859455','#a0ac67')
COURO = arte.pal('#261916','#38251d','#523226','#6e4930','#966845','#b68a5c','#d0a778')


def h(a, b, s=0):
    n = (int(a) * 374761393 + int(b) * 668265263 + s * 172291) & 0xffffffff
    return (((n ^ (n >> 13)) * 1274126177) & 65535) / 65535


def faixa(p, v):
    return p[np.clip(np.floor(v + arte.BAYER_HW * .40).astype(int), 0, len(p) - 1)]


def forma(c, pontos, cor):
    c.mascara(arte.poli(pontos), cor)


def disco(c,x,y,rx,ry,cor):
    c.mascara(arte.elipse(x,y,rx,ry),cor)


def risco(c,pontos,cor):
    for (x,y),(xx,yy) in zip(pontos,pontos[1:]):
        c.linha(x,y,xx,yy,cor)


def tecido(c, x, y, w, ht, p, meio=3, veio=False):
    c.ret(x,y,w,ht,p[max(meio-2,0)])
    c.ret(x+1,y,w-2,ht-1,p[meio])
    c.ret(x+1,y,w-2,1,p[min(meio+2,6)])
    c.ret(x+1,y+1,1,max(0,ht-3),p[min(meio+1,6)])
    for yy in range(y+2,y+ht-1):
        for xx in range(x+2,x+w-1):
            grain=h(xx//3 if veio else xx,yy,53)
            if grain < .14 or grain > .88:
                c.p(xx,yy,p[min(6,max(0,meio+(1 if grain>.88 else -1)))])


def rebite(c,x,y,p=LATAO):
    c.p(x+1,y+1,p[0])
    c.p(x,y,p[5])
    c.p(x+1,y,p[3])


def arco(c, ax, ay, rx, ry, largura, p, semente):
    d = np.hypot((X-ax)/rx, (Y-ay)/ry)
    d_in = np.hypot((X-ax)/(rx-largura), (Y-ay)/(ry-largura))
    m = (Y<=ay)&(d<=1)&(d_in>=1)
    ang=(np.arctan2((Y-ay)/ry,(X-ax)/rx)+math.pi)/math.pi*max(8,int(rx*math.pi/7))
    bloco=np.floor(ang)
    gr=arte.ruido(semente,1.7)
    tom=2.5+(gr-.5)*2.2+(np.sin(bloco*23)*.5)+((X-ax)/rx*.75)
    tom += (d>.94)*1.35-(d_in<1.08)*.95
    tom=np.where((ang%1)<.11, .7+gr, tom)
    c.mascara(m,faixa(p,tom))


def cobre(c, pontos, r=3):
    distancia=arte.dist_segmentos(pontos)
    for dx,dy,esp,col in [(0,0,r+.6,COBRE[0]),(-1,-1,r-.04,COBRE[2]),(-1,-1,r*.60,COBRE[3]),
                         (-1,-2,r*.26,COBRE[5])]:
        m=np.roll(np.roll(distancia<=esp,dy,axis=0),dx,axis=1)
        c.mascara(m,col)


def pinheiro(c, x, y, altura, semente):
    # Galhos irregulares, ponta a ponta, sem repetir a mesma silhueta.
    for i in range(altura):
        yy = y-altura+i
        passo=(i % (7 + semente % 4))
        largura=int(i*.24*(.64+.36*passo/(6+semente%4)))
        for xx in range(x-largura,x+largura+1):
            u=(xx-x)/max(largura,1)
            n=h(xx,yy,semente)
            if abs(u)>.70 and n<.19:
                continue
            cor=1.2+1.55*(u<-.1)+n*1.4+.9*(passo==0)-.55*(passo==3)
            c.p(xx,yy,MUSGO[int(np.clip(cor,0,5))])
    risco(c,[(x,y-3),(x-1,y+3)],VIGA[3])


def terreno():
    chão=arte.Camada()
    # Base em pedra irregular com projeção que converge para a encosta.
    distancia=1180 / np.maximum(Y-68,1)
    u=(X-234)*distancia/35
    q=np.floor(distancia/1.17)
    b=np.floor((u+np.sin(q*14.16)*2.4)/(5.5+np.sin(q*3.9)*1.35))
    id_=q*4096+b
    junta=np.zeros((H,W),bool)
    junta[1:]|=id_[1:]!=id_[:-1]
    junta[:,1:]|=id_[:,1:]!=id_[:,:-1]
    fibra=arte.ruido(61,6)*.52+arte.ruido(62,1.3)*.48
    var=np.sin(q*104.72+b*18.831)
    top=np.roll(junta,1,axis=0)&~junta
    tom=2.55+var*.73+(fibra-.5)*2.75+top*1.10
    tom=np.where(junta,.3+fibra*.85,tom)
    m=Y>=126-((X-240)*.026)
    chão.mascara(m,faixa(CALCADA,tom))
    calha=(Y>151)&(np.sin((Y+X*.14)/13)>.64)&(fibra>.62)&~junta
    chão.mascara(calha& m,FAIXA_UMIDA)
    m_folha=(X<151)|(X>393)
    chão.mascara(junta&m&m_folha&(fibra>.53),faixa(MUSGO,1.3+fibra*2.7))
    ervas = arte.ruido(413, 9)*.62 + arte.ruido(414, 3)*.38
    beira = 120 + 67*np.exp(-((X-231)/108)**2) + 12*np.sin(X/19)
    borda = m & (Y > beira + (ervas-.5)*24)
    limite = (ervas-.5)*29 + 10*np.sin(Y/7)
    borda &= (X < 183+limite) | ((X > 299-limite) & (Y > 160-limite*.36))
    chão.mascara(borda, faixa(MUSGO, .65 + ervas*3.1 + fibra*.72))
    rng=np.random.default_rng(413)
    for i in range(660):
        x, y=int(rng.integers(1,W-1)),int(rng.integers(125,H))
        if (x-235)**2+((y-154)*2.8)**2<3300 or not m[y,x]:
            continue
        p=MUSGO if h(x,y,32)>.50 else CALCADA
        chão.p(x,y,p[int(rng.integers(1,5))])
        if i%5==0:
            chão.linha(x,y,x+2,y-1,p[2])
    for i in range(2850):
        x, y = int(rng.integers(2, W-2)), int(rng.integers(125, H))
        if not borda[y,x]:
            continue
        comprimento = 1 + int(h(x,y,96)*3.9)
        inclinação = int(h(x,y,93)*5)-2
        tom = min(5, 1 + int(ervas[y,x]*4) + int(i%7==0))
        chão.linha(x,y,x+inclinação,y-comprimento,MUSGO[tom])
        if i%19==0:
            chão.p(x+inclinação,y-comprimento,CALCADA[4+i%2])
    for x,y,r in [(157,147,4),(163,150,2),(343,157,3),(351,161,6),(367,167,3),
                  (305,187,4),(323,190,2),(124,173,6),(132,177,3)]:
        arte.pedra(chão,x,y,r,r*.48,(-.8,-.7),43+x,musgo=.76,paleta=CALCADA)
    return chão


FAIXA_UMIDA=arte.hexa('#56574b')


def talude():
    c=arte.Camada()
    # Um barranco de verdade entre o velho caminho e o ramal na traseira.
    curva=124-.077*(X-277)+arte.ruido(15,11)*2
    m=(Y>=curva-10)&(Y<=curva+6)&(X>98)
    textura=arte.ruido(16,2)*.52+arte.ruido(10,7)*.48
    base=1.95+textura*1.8+(Y<curva-7)*1.1
    c.mascara(m,faixa(PAREDE,base))
    yb=arte.ruido(17,2.75)>.68
    c.mascara(m&yb,faixa(MUSGO,1.6+textura*2.2))
    for x in range(117,479,8):
        y=round(124-(x-277)*.077)
        arte.pedra(c,x,y,4.7,2.3,(-.8,-.7),87+x,musgo=.54,paleta=CALCADA)
    for x in [117,151,177,202,233,260]:
        y=round(124-(x-277)*.077)
        tecido(c,x,y-19,4,18,VIGA,3,True)
    for x in range(117,260):
        y=round(104-(x-277)*.068+math.sin(x/9)*.9)
        c.ret(x,y,1,2,VIGA[4])
        c.p(x,y+2,VIGA[1])
        if x%5==0:
            c.p(x,y,VIGA[6])
    return c


def ramal(e):
    c=arte.Camada()
    x0,y0,x1,y1=TRILHO
    def y(x):
        return y0+(x-x0)/(x1-x0)*(y1-y0)
    forma(c,[(x0,y0),(x1,y1),(x1,y1+14),(x0,y0+15)],CALCADA[1])
    for x in range(x0,x1):
        yy=round(y(x))
        for d in range(3,14):
            f=h(x,yy+d,719)
            if f>.31:
                c.p(x,yy+d,CALCADA[min(4,int(f*4))])
    for x in range(x0+3,x1,7):
        yy=y(x)
        forma(c,[(x-1,yy),(x+3,yy-1),(x+7,yy+12),(x+3,yy+13)],VIGA[1])
        risco(c,[(x,yy),(x+4,yy+11)],VIGA[4])
    for d in (2,9):
        for x in range(x0,x1):
            yy=round(y(x))+d
            c.ret(x,yy,1,2,FERRO[1])
            c.p(x,yy,FERRO[4+(x%7==0)])
            if x%7==0:
                c.p(x,yy+1,COBRE[4])
    return c


def lampiao(c,e,x,y):
    tecido(c,x-2,y-1,5,7,FERRO,2)
    c.ret(x-3,y-3,7,2,FERRO[2])
    c.ret(x-4,y+6,9,2,LATAO[3])
    for yy in range(y,y+6):
        for xx in (x-1,x+1):
            col='#ffd38b' if xx>x else '#fff1ba'
            c.p(xx,yy,col); e.p(xx,yy,col)
    c.p(x,y-4,LATAO[5])


def alvenaria(c,x0,y0,x1,y1,seed):
    m=(X>=x0)&(X<x1)&(Y>=y0)&(Y<y1)
    fila=np.floor((Y-y0)/5)
    col=np.floor((X+(fila%2)*4)/8)
    gr=arte.ruido(seed,2)
    junta=((Y-y0)%5==0)|((X+(fila%2)*4)%8==0)
    tom=2.2+np.sin(fila*61+col*113)*.86+(gr-.5)*2.35
    tom+=((Y-y0)%5==1)*1.36-(Y>y1-5)*1
    c.mascara(m,faixa(PAREDE,np.where(junta,.35+gr,tom)))


def pequena_estacao(e):
    c=arte.Camada()
    alvenaria(c,374,54,446,111,59)
    # Madeira da cobertura, telha por telha, recortando o céu atrás do trem.
    cumeeira=[(366,58),(398,32),(452,47),(446,62)]
    forma(c,cumeeira,TELHA[1])
    m=arte.poli(cumeeira)
    u=(Y-.28*(X-397)-32)
    faixa_,col=np.floor(u/5),np.floor((X+np.floor(u/5)%2*4)/8)
    cada=2.4+np.sin(faixa_*13.7+col*27.3)*.76+arte.ruido(60,1.7)*1.7
    cada-=((u%5)>3.6)*1.7; cada+=((u%5)<1.2)*.55
    c.mascara(m,faixa(TELHA,cada))
    risco(c,[(366,58),(398,31),(452,47)],TELHA[6])
    risco(c,[(366,60),(397,40),(441,54),(447,62)],VIGA[0])
    for x in (377,399,423,443):
        tecido(c,x,62,3,47,VIGA,3,True)
    for x,y,w,ht in [(385,68,14,13),(410,71,13,14)]:
        tecido(c,x-2,y-2,w+4,ht+4,VIGA,3)
        c.ret(x,y,w,ht,'#e4ad67'); e.ret(x,y,w,ht,'#ffd17f',.84)
        for j in (1,w//2,w-2):
            c.ret(x+j,y,1,ht,VIGA[3])
        c.ret(x,y+ht//2,w,1,VIGA[2])
        risco(c,[(x+3,y+ht-2),(x+w-3,y+3)],'#f6d1a1')
    # Estrado, suporte e enrolador da mangueira de alimentação para o pátio.
    for x in (391,420,442):
        tecido(c,x,102,4,10,VIGA,2)
    for t in range(4):
        tecido(c,372+t*2,101+t*2,78-t*3,4,VIGA,3,True)
    cobre(c,[(427,53),(427,66),(435,71),(449,71),(456,77),(456,103)],2.2)
    for y in (57,65,93):
        c.ret(454 if y>70 else 425,y,6,2,LATAO[4])
    lampiao(c,e,433,79)
    return c


def roda(c,x,y,raio):
    disco(c,x,y,raio+1,raio+1,FERRO[0])
    disco(c,x,y,raio,raio*.94,COBRE[3])
    disco(c,x,y,raio-2,raio-2,FERRO[1])
    for t in np.linspace(0,math.tau,9,endpoint=False):
        dx,dy=math.cos(t)*(raio-2),math.sin(t)*(raio-2)
        c.linha(x,y,x+dx,y+dy,FERRO[3+(dy<0)])
    disco(c,x,y,2.6,2.6,LATAO[4]); c.p(x-1,y-1,LATAO[6])


def manometro(c,e,x,y,r):
    disco(c,x,y,r+1,r+1,FERRO[0])
    disco(c,x,y,r,r,LATAO[4])
    disco(c,x,y,r-1,r-1,'#d8bb82')
    for i in range(7):
        t=.42+i*.68
        c.p(x+math.sin(t)*(r-2),y+math.cos(t)*(r-2),FERRO[1])
    risco(c,[(x-1,y+1),(x,y),(x+2,y-2)],FERRO[0])
    e.p(x,y-2,'#e8bc72',.23)


def trem(e):
    c=arte.Camada()
    # Uma única inclinação para o chassi, as cintas e os eixos da máquina.
    x0=329
    def f(x):
        return 113-.071*(x-x0)
    for x in range(315,423):
        y=round(f(x))
        c.ret(x,y-6,1,4,FERRO[1]); c.p(x,y-7,COBRE[3])
    for x,r in [(328,5),(343,7),(364,7),(385,7),(410,5)]:
        roda(c,x,round(f(x))-1,r)
    risco(c,[(333,f(333)),(350,f(350)-1),(388,f(388)-1)],FERRO[3])
    risco(c,[(335,f(335)-1),(350,f(350)-2),(386,f(386)-2)],FERRO[5])
    for x in (343,364,385):
        rebite(c,x+1,round(f(x))-1,COBRE)
    # Cabine em madeira e ferro, com vidros de âmbar.
    x=399
    y=round(f(x))
    tecido(c,x-4,y-35,25,29,VERDE,3)
    forma(c,[(x-7,y-34),(x-4,y-42),(x+19,y-43),(x+24,y-39),(x+22,y-35)],FERRO[1])
    risco(c,[(x-6,y-36),(x-3,y-41),(x+19,y-43)],FERRO[5])
    for i in range(5):
        c.linha(x-4+i*5,y-36,x-2+i*5,y-40,FERRO[3])
    tecido(c,x+5,y-31,12,12,LATAO,3)
    c.ret(x+7,y-29,8,8,'#eeb26b')
    e.ret(x+7,y-29,8,8,'#ffc67d',.82)
    c.ret(x+10,y-30,1,10,VIGA[1])
    c.linha(x+7,y-24,x+13,y-27,'#ffe1ac')
    tecido(c,x+4,y-16,14,7,VERDE,4)
    for xx in (x+6,x+16):
        rebite(c,xx,y-14)
    # Cilindro pintado em faixas seguindo a seção. Recortes dos aros preservam a forma.
    inicio,fim=329,397
    for x in range(inicio,fim):
        cy=f(x)-19
        for yy in range(round(cy-12),round(cy+13)):
            v=(yy-cy)/12
            normal=math.sqrt(max(0,1-min(1,abs(v))**2))
            luz=max(0,-v*.47+normal*.63)
            verniz=math.exp(-((v+.51)/.17)**2)*(.75+.2*math.sin(x/8))
            sombra_anel=min(1, min(abs(x-anel) for anel in (336,350,367,383,395))/3)
            g=(h(x,yy,413)-.5)*.58
            p=VERDE if x>336 else FERRO
            tom=np.clip(.55+luz*4.5+verniz*1.7- (1-sombra_anel)*.87+g,0,6)
            c.p(x,yy,p[int(tom)])
            if .54<v<.72 and x%6!=0:
                c.p(x,yy,p[3]*np.array([.71,.92,1.06]))
    for x in (336,350,367,383,395):
        yb=round(f(x)-19)
        for y in range(yb-12,yb+13):
            curva=round(.9*(1-abs(y-yb)/13))
            c.ret(x+curva,y,2,1,LATAO[2 if y>yb+5 else 4])
            if y in (yb-8,yb,yb+6): c.p(x+curva,y,LATAO[6])
    for começo,fim in ((339,348),(353,365),(370,381),(386,393)):
        for x in range(começo,fim):
            y=round(f(x))-26
            c.p(x,y,VERDE[4+(h(x,y,764)>.5)])
            c.p(x,y+12,VERDE[1])
            if x in (começo,fim-1):
                rebite(c,x,y+3,COBRE)
    disco(c,331,round(f(329))-19,9,14,FERRO[1])
    disco(c,329,round(f(329))-19,8,13,FERRO[0])
    disco(c,328,round(f(328))-19,7,12,COBRE[4])
    disco(c,327,round(f(327))-19,5,10,FERRO[2])
    for i in range(9):
        t=i*math.tau/9
        rebite(c,round(328+5.8*math.cos(t)),round(f(328)-19+10*math.sin(t)),COBRE)
    lampiao(c,e,325,87)
    forma(c,[(325,106),(334,106),(328,113),(320,114)],FERRO[1])
    for n in range(4):
        risco(c,[(323+n*2,109),(320+n*2,113)],COBRE[4])
    tecido(c,CHAMINE[0]-3,CHAMINE[1]+1,7,14,FERRO,3)
    disco(c,*CHAMINE,5.8,2.3,FERRO[3])
    disco(c,CHAMINE[0],CHAMINE[1]-1,4.9,1.2,FERRO[0])
    for x,y in [(364,78),(382,77)]:
        disco(c,x,y+3,7.5,3,LATAO[2])
        disco(c,x,y,5,6,LATAO[4])
        disco(c,x-1,y-2,3,3,LATAO[5])
        c.p(x-2,y-3,LATAO[6])
    cobre(c,[(333,101),(344,102),(361,100),(383,99),(391,95),(394,89)],1.45)
    cobre(c,[(337,105),(348,106),(375,104),(392,101),(398,93)],1.45)
    cobre(c,[(360,81),(359,73),(364,68),(375,70),(380,75)],1.7)
    for x,y in [(346,102),(363,101),(378,100),(391,96),(367,69)]:
        rebite(c,x,y)
    manometro(c,e,385,72,4)
    # Caixote de carvão e rearme da tubulação.
    tecido(c,425,86,13,13,VERDE,2)
    for i in range(23):
        x=426+i%11
        c.p(x,85+i//11,FERRO[1+int(h(i,17,6)*4)])
    tecido(c,424,98,15,3,COBRE,3)
    tecido(c,441,80,15,23,VERDE,3)
    for y in range(84,100,4):
        c.linha(444,y,453,y,FERRO[1])
        c.linha(445,y+1,453,y+1,VERDE[5])
    cobre(c,[(437,99),(441,97),(443,94),(443,82),(446,78),(450,78)],1.55)
    roda(c,449,93,4)
    for x,y in [(441,82),(449,82),(441,98),(453,99)]:
        rebite(c,x,y)
    return c


def prensa(e):
    c=arte.Camada()
    # Ponto de abastecimento de vapor, atrás do ponto de descanso.
    x,y=284,105
    alvenaria(c,x-5,y-2,x+30,y+13,637)
    tecido(c,x-7,y+9,39,4,CALCADA,3)
    tecido(c,x-4,y-2,36,5,PAREDE,3)
    disco(c,x+2,y-9,9.5,7,FERRO[1])
    tecido(c,x-7,y-28,18,22,VERDE,3)
    disco(c,x+2,y-26,9.5,4,LATAO[3])
    tecido(c,x-7,y-17,18,3,COBRE,3)
    tecido(c,x-7,y-8,18,3,COBRE,3)
    manometro(c,e,x+4,y-21,4)
    cobre(c,[(x+2,y-29),(x+2,y-37),(x+7,y-42),(x+14,y-43),(x+17,y-36),(x+17,y-18)],2.3)
    roda(c,x+21,y-13,6)
    risco(c,[(x+22,y-13),(x+29,y-14),(x+34,y-12)],COBRE[4])
    c.ret(301,72,4,25,FERRO[2]); c.p(301,72,LATAO[6])
    c.ret(299,71,6,2,FERRO[5])
    forma(c,[(304,80),(307,80),(307,83),(309,86),(302,86),(304,83)],LATAO[4])
    risco(c,[(304,82),(304,84),(303,85)],LATAO[6])
    c.p(305,87,LATAO[2])
    return c


def objetos(e):
    c=arte.Camada()
    fx,fy=FOGO
    queimador(c,e,fx,fy)
    # A bolsa sustenta o gato. Um banco, livros e uma garrafa dão uso ao lugar.
    tecido(c,193,159,22,10,COURO,3,True)
    forma(c,[(193,159),(197,155),(214,155),(215,159)],COURO[4])
    tecido(c,196,158,3,10,LATAO,3)
    tecido(c,208,158,3,10,LATAO,3)
    risco(c,[(202,155),(203,152),(208,152),(210,155)],COBRE[4])
    for x in (172,191):
        tecido(c,x,143,3,14,VIGA,2)
    tecido(c,168,143,28,5,VIGA,4,True)
    tecido(c,171,134,24,5,VIGA,3,True)
    tecido(c,175,141,9,2,COBRE,3)
    tecido(c,182,139,7,2,VERDE,3)
    for x,y,r in [(147,165,7),(317,165,8),(365,154,8),(436,153,12)]:
        arte.pedra(c,x,y,r,r*.51,(-.64,-.83),810+x,musgo=.61,paleta=CALCADA)
    for x,y in [(116,158),(143,156),(172,169),(325,167),(362,157),(444,154),(462,174)]:
        for i in range(13):
            dx=int((h(i,x,31)-.5)*13); dy=int(h(i,y,552)*10)+2
            risco(c,[(x,y),(x+dx//2,y-dy//2),(x+dx,y-dy)],MUSGO[2+i%4])
            if i%4==0:
                c.p(x+dx+1,y-dy+1,'#b39d68')
    # Caixotes no limite da luz, lenha e um lampião do caminho.
    tecido(c,310,146,18,12,VIGA,3,True)
    tecido(c,317,137,14,10,VIGA,3,True)
    risco(c,[(310,156),(327,147)],VIGA[5])
    risco(c,[(318,145),(330,138)],VIGA[5])
    # Parafusos, encaixes e ferramentas de manutenção encostadas nos caixotes.
    for x,y in [(312,148),(326,148),(312,155),(326,155),(319,139),(329,139)]:
        rebite(c,x,y)
    risco(c,[(299,163),(308,161),(313,157)],FERRO[5])
    risco(c,[(297,162),(298,164),(301,164)],LATAO[5])
    risco(c,[(311,157),(313,157),(315,159)],FERRO[6])
    for x,y,w in [(340,143,11),(362,147,14),(392,143,17)]:
        tecido(c,x,y,w,8,FERRO,3)
        for xx in range(x+2,x+w-2,3):
            c.ret(xx,y+2,1,4,COBRE[3])
    tecido(c,221,111,4,25,VIGA,3)
    risco(c,[(223,112),(227,111),(231,112)],LATAO[3]); lampiao(c,e,231,116)
    return c


def queimador(c, e, x, y):
    disco(c,x,y+4,29,9,'#181713')
    disco(c,x,y+2,25,8,FERRO[3])
    disco(c,x,y,22,7,FERRO[1])
    cobre(c,[(x-24,y+1),(x-29,y-1),(x-29,y-10),(x-25,y-13),(x-20,y-12),(x-18,y-6)],2)
    cobre(c,[(x+23,y+2),(x+28,y+2),(x+32,y+5),(x+37,y+4)],2)
    for dx in (-24,24):
        tecido(c,x+dx-2,y-3,5,9,LATAO,3)
        rebite(c,x+dx,y)
    for dx in (-14,14):
        tecido(c,x+dx-3,y+1,7,9,FERRO,3)
    disco(c,x,y,18,6,FERRO[0])
    disco(c,x,y-4,18,6,LATAO[4])
    disco(c,x,y-4,15,4,COBRE[0])
    for dx in range(-13,14,3):
        c.ret(x+dx,y-5,2,2,'#282f29')
        c.p(x+dx,y-2,FERRO[4])
    for i in range(15):
        ang=i*.25+.25
        dx,dy=round(17*np.cos(ang)),round(5*np.sin(ang))
        rebite(c,x+dx,y-4+dy)
    manometro(c,e,x-24,y-14,4)


def condensadora(e):
    c=arte.Camada()
    x,y=77,119
    alvenaria(c,x-28,y-3,x+28,y+10,451)
    forma(c,[(x-25,y-25),(x-16,y-58),(x+17,y-63),(x+27,y-44),
             (x+27,y-4),(x-24,y-4)],ZINCO[1])
    disco(c,x,y-60,18,7,ZINCO[5])
    disco(c,x,y-58,19,6,ZINCO[3])
    for xx in range(x-18,x+19):
        tom=int(np.clip(1.4+3.6*math.exp(-((xx-x+7)/12)**2)+.4*h(xx,y,31),1,5))
        c.ret(xx,y-59,1,48,ZINCO[tom])
        for yy in range(y-54,y-12,5):
            if h(xx,yy,382)>.69:
                c.p(xx,yy,ZINCO[max(1,tom-1)])
    for yy in (y-53,y-36,y-19):
        disco(c,x,yy,20,5,COBRE[1])
        disco(c,x,yy-2,20,4,COBRE[4])
        disco(c,x,yy-3,17,3,ZINCO[3])
        for xx in range(x-16,x+17,5):
            rebite(c,xx,yy+1)
    for xx in (x-21,x+20):
        tecido(c,xx,y-48,4,52,FERRO,3)
        tecido(c,xx-2,y+1,8,5,LATAO,2)
    cobre(c,[(x-17,y-19),(x-27,y-21),(x-29,y-28),(x-28,y-56),(x-23,y-61),(x-16,y-61)],2)
    cobre(c,[(x+7,y-62),(x+7,y-77),(x+11,y-82),(x+15,y-82),(x+19,y-76),(x+19,y-69)],2.35)
    cobre(c,[(x+16,y-25),(x+30,y-25),(x+34,y-21),(x+35,y-9),(x+40,y-5),(x+76,y-5)],3.1)
    for xx in (x+41,x+57,x+73):
        tecido(c,xx,y-9,4,8,LATAO,3)
        rebite(c,xx+1,y-7)
        tecido(c,xx+1,y,2,7,FERRO,2)
    roda(c,x+22,y-22,7)
    manometro(c,e,x-6,y-34,7)
    resistente=arte.poli([(x-10,y-25),(x+3,y-25),(x+3,y-8),(x-10,y-8)])
    c.mascara(resistente,FERRO[2])
    for yy in range(y-22,y-9,3):
        c.ret(x-7,yy,8,1,COBRE[3])
        c.p(x-7,yy-1,COBRE[5])
    lampiao(c,e,x+22,y-46)
    return c


def arvore_frente():
    c=arte.Camada()
    # Os primeiros planos escurecem a moldura e encostam o caminho no mato.
    for i,(x,y,r) in enumerate([(-10,51,55),(41,17,43),(86,1,31),(16,7,36),(474,52,37),(505,98,45),
                                 (2,192,39),(40,207,33),(481,204,37)]):
        arte.copa(c,x,y,r,arte.FOLHA_DOSSEL,(-.6,-.9),880+i,dens=.66)
    arte.tronco(c,11,13,187,16,(-.70,-.80),581,musgo=.66)
    arte.tronco(c,477,26,191,12,(-.70,-.80),582,musgo=.58)
    for i in range(420):
        x,y=int(h(i,10,75)*480),int(179+h(i,11,566)*21)
        if x<91 or x>393:
            c.linha(x,y,x+int(h(i,x,22)*13)-6,y-2-int(h(i,y,12)*9),MUSGO[1+i%3])
    return c


TIJOLO = arte.pal('#222429','#343139','#504348','#655358','#84625a','#a47b64','#bf9778')
ZINCO = arte.pal('#16282d','#243a3d','#2d5050','#416364','#577a74','#73958b','#91a99b')


def fabrica(c, e, x, base, w, altura, semente, torre=False):
    topo = base-altura
    tecido(c,x,topo,w,altura,TIJOLO,3)
    profundidade = max(3,w//4)
    forma(c,[(x+w,topo),(x+w+profundidade,topo+4),(x+w+profundidade,base+2),(x+w,base)],TIJOLO[1])
    for y in range(topo+2,base,3):
        c.linha(x+2,y,x+w-2,y,TIJOLO[2])
        for xx in range(x+3+(y%2)*2,x+w-1,5):
            c.p(xx,y+1,TIJOLO[2+int(h(xx,y,semente)*3)])
    if torre:
        for i,(m,h_,p) in enumerate([(0,4,ZINCO),(2,4,TIJOLO),(4,5,ZINCO),(6,4,LATAO)]):
            largura=max(2,w-2*m)
            tecido(c,x+m,topo-h_,largura,h_,p,4-i%2)
            topo-=h_-1
        centro=x+w//2
        risco(c,[(centro,topo-6),(centro,topo)],LATAO[4])
    elif semente%3==0:
        for j in range(0,w,7):
            forma(c,[(x+j-1,topo+1),(x+j+2,topo-5),(x+j+6,topo+1)],ZINCO[3])
            c.linha(x+j-1,topo+1,x+j+2,topo-5,ZINCO[5])
            c.p(x+j+2,topo-1,TIJOLO[5])
        c.ret(x-1,topo,w+2,2,TIJOLO[2])
    elif semente%3==1:
        arco(c,x+w//2,topo+5,w//2+1,10,2,ZINCO,semente)
        forma(c,[(x,topo+5),(x+2,topo+1),(x+w//2,topo-2),(x+w-2,topo+1),(x+w,topo+5)],ZINCO[2])
        for xx in range(x+3,x+w-1,4):
            c.linha(xx,topo+1,xx,topo+4,ZINCO[5])
    else:
        forma(c,[(x-2,topo+2),(x+1,topo-4),(x+w-3,topo-6),
                 (x+w+profundidade,topo),(x+w+profundidade,topo+3)],ZINCO[3])
        for j in range(1,w-2,3):
            c.linha(x+j,topo-3,x+j-2,topo+1,ZINCO[4+j%2])
    c.ret(x-1,base-2,w+profundidade+2,2,TIJOLO[2])
    for y in range(base-9,topo+6,-9):
        c.ret(x-1,y+5,w+3,1,TIJOLO[4])
        for xx in range(x+3,x+w-2,5):
            c.ret(xx-1,y,4,4,TIJOLO[1])
            if h(xx,y,semente)>.48:
                c.ret(xx,y,2,3,'#c18950')
                e.ret(xx,y,2,2,'#ffc080',.35+h(xx,y,semente)*.48)
                c.p(xx+1,y+1,'#e2ac6b')
            else:
                c.ret(xx,y,2,3,ZINCO[1])
            c.p(xx,y-1,TIJOLO[5])
    for xx in (x+1,x+w-1):
        for y in range(topo+7,base-3,5):
            c.p(xx,y,TIJOLO[4])


def chaminé(c, e, x, base, altura, largura):
    topo=base-altura
    forma(c,[(x,base),(x+1,topo),(x+largura-2,topo),(x+largura,base)],TIJOLO[3])
    c.linha(x+1,topo,x,base,TIJOLO[5])
    c.linha(x+largura-3,topo,x+largura-1,base,TIJOLO[1])
    for y in range(topo+6,base,6):
        c.linha(x+1,y,x+largura-2,y,TIJOLO[2])
    tecido(c,x-1,topo-1,largura+2,4,ZINCO,3)
    c.p(x+largura//2,topo,'#c38a4e')
    e.p(x+largura//2,topo,'#ec915b',.42)


def dirigível(c, e, x,y,w,h_):
    # Barco de inspeção: casco de cobre em quilha e um envelope com nervuras.
    rf=(X-x)/w
    vf=(Y-y)/h_
    m=(rf*rf+vf*vf*(1.07+.27*np.clip(rf,-1,1)))<1
    nervura=np.abs((rf*8-vf*vf*.45)%1-.5)<.09
    textura=arte.ruido(x+y,1.3)-.5
    tom=3.2-vf*2+textura*.87+nervura*.94
    c.mascara(m,faixa(COBRE,tom))
    c.mascara(m & (((np.abs(vf-.22)<.09)|(np.abs(vf+.52)<.064)) & (np.abs(rf)<.94)),faixa(LATAO,tom+.7))
    forma(c,[(x-w+4,y-1),(x-w-7,y-9),(x-w-11,y-7),(x-w-9,y+7),
             (x-w+7,y+5)],ZINCO[3])
    risco(c,[(x-w-10,y-7),(x-w-8,y+7),(x-w+6,y+4)],ZINCO[1])
    for dx in range(-9,1,2):
        risco(c,[(x-w+dx,y+dx//2),(x-w+dx+4,y+4)],ZINCO[4])
    for dx in range(-w+4,w-6,6):
        if dx%4:
            rebite(c,x+dx,y+int(h_*.3))
    for dx in (-int(w*.53),int(w*.43)):
        risco(c,[(x+dx,y+h_-2),(x+int(dx*.7),y+h_+5)],LATAO[4])
    forma(c,[(x-w//2,y+h_+4),(x+w//2+4,y+h_+3),(x+w//3,y+h_+8),(x-w//3,y+h_+9)],ZINCO[2])
    c.linha(x-w//3,y+h_+5,x+w//3,y+h_+5,COBRE[4])
    for dx in range(-w//3,w//3,4):
        c.p(x+dx,y+h_+5,'#cdac73')
        e.p(x+dx,y+h_+5,'#ffc985',.5)
    c.linha(x+w//5,y-h_+1,x+w//5,y-h_-5,LATAO[4])
    if w>30:
        tecido(c,x-20,y-h_-3,13,5,COBRE,4)
        tecido(c,x-10,y-h_-4,5,4,ZINCO,4)
        tecido(c,x+16,y+h_+6,7,4,FERRO,4)
        for dx in range(-w+7,w-9,6):
            c.p(x+dx,y-h_//3,LATAO[5])
            c.p(x+dx,y+2,COBRE[1])
        for dx in (-13,13):
            c.linha(x+dx,y+h_+7,x+dx,y+h_+11,LATAO[4])
            disco(c,x+dx,y+h_+11,2.5,1.5,ZINCO[3])
        for dx in (-21,-9,3,15,26):
            tecido(c,x+dx-3,y+1,6,3,FERRO,3)
            for pos in range(x+dx-2,x+dx+2):
                c.p(pos,y+2,COBRE[3+(pos%2)])
        disco(c,x+w-3,y,3.8,3.4,FERRO[2])
        rebite(c,x+w-2,y-1)
        e.p(x+w+1,y,'#ffc978',.7)


CHAMINES_BAIRRO=[(188,113,43,8),(222,113,47,10),(276,112,47,9),(357,108,49,9),
                 (412,96,55,12),(438,98,65,12),(451,107,59,10)]


def bairro():
    longe, meio, e = arte.Camada(), arte.Camada(), arte.Camada()
    for i,x in enumerate(range(92,448,11)):
        base=104+round(4*math.sin(x/12))
        fábrica_altura=13+int(16*h(x,i,62))
        fabrica(longe,e,x,base,10+i%6,fábrica_altura,12+i,i%8==6)
    for x,base,w,altura,torre in [
        (137,124,22,30,False),(154,125,18,39,True),(169,120,18,27,False),
        (192,120,25,31,False),(215,123,17,37,False),
        (247,124,18,34,True),(259,124,23,28,False),
        (286,119,21,41,False),(309,118,22,43,True),(334,117,24,28,False),
        (356,121,24,40,False),(376,121,23,40,True),
        (419,118,24,57,True),(444,117,25,58,False),
    ]:
        fabrica(meio,e,x,base,w,altura,x,torre)
    for x,base,altura,w in CHAMINES_BAIRRO:
        chaminé(meio,e,x,base,altura,w)
    for início,fim,y in [(143,208,103),(194,269,111),(274,349,101),(349,414,97),(405,469,86)]:
        meio.linha(início,y,fim,y,ZINCO[4])
        meio.linha(início,y+3,fim,y+3,TIJOLO[4])
        for x in range(início,fim-3,5):
            meio.linha(x,y,x+4,y+3,ZINCO[3])
            meio.p(x,y+4,TIJOLO[2])
            if x%3==0:
                e.p(x,y,'#ffae66',.33)
    for x,y,w in [(185,101,12),(269,104,14),(344,94,12),(406,105,14)]:
        cobre(meio,[(x,y+15),(x,y),(x+3,y-3),(x+w-2,y-3),(x+w,y),(x+w,y+19)],1.35)
    # Viaduto de serviço: pilares verticais, bocas em ferradura e treliça.
    for x in (115,143,171,199,227):
        y=111+round((x-115)*.053)
        arco(meio,x,y,14,13,3,TIJOLO,x)
        tecido(meio,x-15,y,4,14,TIJOLO,3)
        tecido(meio,x+11,y,4,14,TIJOLO,3)
        tecido(meio,x-2,y-16,4,5,LATAO,3)
        risco(meio,[(x-14,y-15),(x,y-18),(x+14,y-15)],ZINCO[3])
        for dx in (-12,-6,0,6,12):
            meio.linha(x+dx,y-17,x+dx,y-14,TIJOLO[4])
            if dx%12==0:
                e.p(x+dx,y-16,'#ffc985',.38)
    for x,y,w,h_ in [(253,54,15,4),(315,30,40,10),(457,22,19,5)]:
        dirigível(meio,e,x,y,w,h_)
    return longe,meio,e


def fumaça_industrial(periodo):
    c=arte.Camada()
    ruído=arte.fbm(370,(9,4,2),(0.43,0.39,0.18))
    cor={'manha':'#667b80','tarde':'#826d78','noite':'#6692a0'}[periodo]
    for i,(x,base,altura,w) in enumerate(CHAMINES_BAIRRO):
        cx,cy=x+w*.5,base-altura-1
        comprimento=15+9*h(x,base,62)
        densidade=np.zeros((H,W),np.float32)
        for j in range(18):
            t=j/18
            px=cx+t*t*comprimento*.86
            py=cy-t*comprimento*.76+math.sin(t*8+i)*t*2.2
            raio=w*.19+4.6*t
            pluma=np.exp(-(((X-px)/raio)**2+((Y-py)/(raio*.74))**2))
            densidade=np.maximum(densidade,pluma*(1-t)**1.35)
        alfa=np.clip(densidade*(.42+ruído*.76)-.06,0,1)
        for nível in range(1,6):
            faixa_alfa=(alfa*6>=nível)&(alfa*6<nível+1)
            c.mascara(faixa_alfa,cor,nível*.052)
    return c


def visibilidade_da_luz(x, y):
    """Traça raios no plano do piso com altura para bancos, caixas e caldeira."""
    altura=np.zeros((H,W),np.float32)
    for xa,ya,xb,yb,z in [(169,144,195,149,12),(193,157,216,169,11),
                          (216,147,267,153,4),(309,149,330,156,14),(222,129,225,135,21)]:
        altura[ya:yb,xa:xb]=z
    visível=np.zeros_like(altura)
    for deslocamento in (-4,-2,0,2,4):
        origem=x+deslocamento
        livre=np.ones_like(altura)
        for t in np.linspace(.10,.94,24):
            rx=np.clip(np.rint(origem+t*(X-origem)).astype(int),0,W-1)
            ry=np.clip(np.rint(y+t*(Y-y)).astype(int),0,H-1)
            z=15*(1-t)
            livre*=np.where(altura[ry,rx]>z,.67,1)
        visível+=livre/5
    return arte.desfocar(arte.ampliar(visível[...,None]),2.3)[:,:,0]


def piso_molhado(piso, ambiente, luz, visível):
    """Reflexo do horizonte e retorno especular da luz quente sobre os sulcos."""
    ruído=arte.ampliar(arte.fbm(227,(15,6,2),(0.51,0.34,0.15)))
    veios=arte.ampliar(arte.ruido_ret(418,9,1.35))
    x=np.clip(np.rint(ESC*(XX+4*(veios-.5))).astype(int),0,W*ESC-1)
    y=np.clip(np.rint(ESC*(120-(YY-126)*1.12+1.9*(veios-.5))).astype(int),0,H*ESC-1)
    água=arte.suave(.40,.71,ruído)*(.40+veios*.60)*arte.suave(123,141,YY)
    piso[:,:,:3]*=(1-água*.31)[...,None]
    piso[:,:,:3]+=ambiente[y,x,:]*(água*.47)[...,None]
    specular=(np.exp(-((XX-FOGO[0])/(8+((YY-FOGO[1]).clip(0)*.31)))**2)
              *np.exp(-((YY-FOGO[1]-12)/26)**2)*arte.suave(148,158,YY))
    piso[:,:,:3]+=luz*(specular*água*visível*.55)[...,None]
    pontos=(veios>.81)&(ruído>.54)&(YY>132)
    piso[:,:,:3]+=luz*(pontos*specular*visível*.12)[...,None]
    return piso


def pintar(periodo):
    per=cais.PERIODOS[periodo]
    amb=arte.hexa(per['amb'])*per['amb_k']
    sol=arte.hexa(per['sol'])*per['sol_k']
    nevoa=arte.hexa(per['nevoa'])
    ceu=arte.ampliar(cais.pintar_ceu(periodo,per))
    montes,serra=cais.pintar_montes(periodo,per)
    cast=arte.Camada()
    arte.castelo(cast,249,77,per['luz'],periodo=='noite')
    cidade_longe,cidade,cidade_luzes=bairro()
    vertentes=[]
    for fileira, base, amplitude, altura, passo in [
        (0,86,9,9,4), (1,99,11,14,6), (2,120,16,19,7)
    ]:
        costa=arte.Camada()
        curva = base + amplitude*np.cos((X-226)/(62+fileira*14)) + np.sin(X/29+fileira)*4
        névoa_entre_copas = arte.ruido(93+fileira,4)
        costa.mascara(Y>=curva, faixa(MUSGO, .35 + névoa_entre_copas*2.9))
        for x in range(3,W,passo):
            xx = min(W-1,x+int(h(x,fileira,22)*4))
            y = int(curva[0,xx]+h(x,fileira,56)*8)
            pinheiro(costa,xx,y,3+int(h(x,fileira,14)*altura),x+fileira*7)
        vertentes.append(costa)
    def pintar_plano(c, k, sombra=0, desfoque=0, fog=0, lam=()):
        a=arte.ampliar(c.c)
        if desfoque: a=arte.desfocar_rgba(a,desfoque)
        u=a[:,:,:3]
        exposição=amb[None,None,:]*(.76+k*.24)+sol[None,None,:]*(k*(1-.68*sombra))[...,None] if isinstance(sombra,np.ndarray) else amb+sol*k
        cor=u*exposição
        if fog:
            cor+=(nevoa-cor)*fog
        for luz_t, matiz in lam: cor+=u*np.asarray(luz_t)[...,None]*matiz
        a[:,:,:3]=cor
        return a

    img=arte.sobre(ceu,pintar_plano(montes,.27,desfoque=2.2,fog=.26))
    img=arte.sobre(img,pintar_plano(serra,.21,desfoque=1.65,fog=.19))
    for i,costa in enumerate(vertentes):
        img=arte.sobre(img,pintar_plano(costa,.23+i*.10,desfoque=1.8-i*.38,fog=.25-i*.084))
        if i==0:
            img=arte.sobre(img,pintar_plano(cast,.55,desfoque=.97,fog=.28))
        if i==1:
            img=arte.sobre(img,pintar_plano(cidade_longe,.48,desfoque=1.1,fog=.34))
    cidade_luz=np.clip((YY-49)/62,0,1)*arte.suave(111,182,XX)
    luz_celeste=np.exp(-(((XX-364)/65)**2+((YY-26)/26)**2))*.34 if periodo=='noite' else 0
    img=arte.sobre(img,pintar_plano(cidade,.94,desfoque=.40,fog=.14,
                                  lam=((cidade_luz*.23,arte.hexa('#62abb2')),
                                       (luz_celeste,arte.hexa('#a4cddd')))))
    img=arte.sobre(img,arte.desfocar_rgba(arte.ampliar(fumaça_industrial(periodo).c),1.4))
    ar=arte.hexa('#4d929d' if periodo=='noite' else per['nevoa'])
    névoa=np.exp(-((YY-99)/22)**2)*(.075+arte.ampliar(arte.ruido(817,15))*.10)
    névoa*=arte.suave(80,155,XX)
    img+=(ar-img)*névoa[...,None]
    janelas=arte.ampliar(cidade_luzes.c[:,:,:3]*cidade_luzes.c[:,:,3:4])
    janelas*=arte.suave(109,205,XX)[...,None]
    img+=(janelas*.46+arte.desfocar(janelas,4)*.32)*({'manha':.44,'tarde':.66,'noite':1}[periodo])
    bruma=np.exp(-((YY-111)/15)**2)*arte.ampliar(arte.ruido(85,13))
    img+=(nevoa-img)*(bruma*.08)[...,None]
    e=arte.Camada()
    cabana=pequena_estacao(e); ferrovia=ramal(e); comboio=trem(e); comando=prensa(e); frente_ar=arvore_frente()
    condensador=condensadora(e)
    trilha=talude(); chão=terreno(); coisas=objetos(e)
    base=np.where(coisas.c[:,:,3]>.5, np.minimum(169,np.maximum(Y,155)),-1).astype(np.float32)
    if per['sombra']=='contraluz':
        def vetor(xs, bases):
            return (xs-cais.ASTRO['tarde'][0])*.022, np.full_like(xs,.95)
    else:
        vetor=per['sombra'] or (1.13,.33)
    sombra=arte.desfocar(arte.ampliar(arte.projetar_sombra(coisas.c[:,:,3],base,vetor)[...,None]),2.2)[:,:,0]
    sombra*=YY>134
    noite=periodo=='noite'
    foco=arte.luz_em_degraus(*FOGO,89,.43,40)*(1.58 if noite else .89 if periodo=='tarde' else .40)
    luz_pa=arte.luz_em_degraus(231,117,34,.54,44)*(1.30 if noite else .59)
    brilho_trem=arte.luz_em_degraus(326,89,45,.80,55)*(.95 if noite else .43)
    luz_cab=arte.luz_em_degraus(398,79,43,1.14,119)*(.76 if noite else .40)
    pressão=arte.luz_em_degraus(291,90,35,1.28,99)*(.73 if noite else .37)
    quente=arte.hexa('#ff9d4e')
    lamp=arte.hexa('#ffd099')
    luz_condensador=arte.luz_em_degraus(99,73,36,.88,312)*(.55 if noite else .3)
    img=arte.sobre(img,pintar_plano(cabana,.76,desfoque=.73,fog=.04,lam=((luz_cab,lamp),)))
    img=arte.sobre(img,pintar_plano(trilha,.68,desfoque=.45,lam=((luz_pa,lamp),(pressão,quente))))
    img=arte.sobre(img,pintar_plano(ferrovia,.66,desfoque=.33,lam=((brilho_trem,lamp),(pressão,quente))))
    img=arte.sobre(img,pintar_plano(comboio,.82,desfoque=.34,lam=((luz_cab,lamp),(brilho_trem,quente),(pressão,quente))))
    img=arte.sobre(img,pintar_plano(comando,.72,desfoque=.25,lam=((pressão,quente),(luz_pa,lamp))))
    img=arte.sobre(img,pintar_plano(condensador,.69,desfoque=.58,fog=.065,lam=((luz_condensador,lamp),)))
    visível=visibilidade_da_luz(*FOGO)
    chão_luz=pintar_plano(chão,.78,sombra=sombra,lam=((foco*visível*(1-.31*sombra),quente),(luz_pa,lamp),(brilho_trem,lamp),(luz_condensador,lamp)))
    img=arte.sobre(img,piso_molhado(chão_luz,img,quente,visível))
    img=arte.sobre(img,pintar_plano(coisas,.79,lam=((foco,quente),(luz_pa,lamp))))
    emissão=arte.ampliar(e.c[:,:,:3]*e.c[:,:,3:4])
    pot={'manha':.31,'tarde':.57,'noite':.88}[periodo]
    emissão*=np.where(XX>315,.69,1)[...,None]
    emissão*=np.where(XX<120,.66,1)[...,None]
    img+=emissão*.63*pot+arte.desfocar(emissão,6)*pot*.55+arte.desfocar(emissão,19)*pot*.28
    # Ar visível junto ao lampião e à fogueira. As zonas escuras ficam verdes e azuis.
    f=arte.facho(231,116,249,175,2.2,22,1.13)*(0.39+arte.ampliar(arte.ruido(321,5))*.61)
    f*=np.exp(-((YY-136)/26)**2)
    img+=f[...,None]*lamp*(.16 if noite else .073)
    for i in range(210):
        x=int(ESC*(184+h(i,4,33)*190));y=int(ESC*(86+h(i,8,38)*77))
        q=f[y,x]*.56+luz_cab[y,x]*.11
        if q>.059:
            img[y:y+2,x:x+2]+=q*lamp*.43
    img=arte.sobre(img,pintar_plano(frente_ar,.28,desfoque=2.45,lam=((foco*.18,quente),)))
    laterais=np.clip(((XX-265)/346)**2+((YY-106)/183)**2-.10,0,.8)
    calma=(1-arte.suave(78,191,XX))*.23
    img*=1-(laterais*.57+calma)[...,None]
    alto=img*np.clip((img.mean(axis=2)-.65)*3.1,0,1)[...,None]
    img+=arte.desfocar(alto,9)*.31+arte.desfocar(alto,29)*.21
    joelho=.74
    img=np.where(img<joelho,img,joelho+(1-joelho)*(1-np.exp(-(img-joelho)/(1-joelho))))
    img+=(np.random.default_rng(121).random(img.shape[:2])[...,None]-.5)*.01
    return Image.fromarray((img.clip(0,1)*255).astype('uint8'))


def fumaca(pasta):
    """Folha nova: 20 quadros de fumaça à altura da mini-locomotiva."""
    w,h,n=68,43,20
    yy,xx=np.mgrid[:h,:w]
    folha=Image.new('RGBA',(w*n,h))
    for i in range(n):
        a=i*math.tau/n
        dens=np.zeros((h,w))
        for j in range(26):
            t=j/26
            x=19+44*t**1.45+2.9*math.sin(t*9-a)*t
            y=38-34*t+2.7*math.sin(t*9-a*2)*t
            r=1.10+t*7.3
            mascara=np.exp(-((xx-x)/r)**2-((yy-y)/(r*.67+.45))**2)
            dens=np.maximum(dens,mascara*math.exp(-1.9*t)*(.72+.28*math.sin(t*22-a)))
        dens*=.82+.16*np.sin(xx*.88+yy*.32-a)+.12*np.cos(yy*.53+xx*.61+a)
        borda=(dens-np.roll(dens,2,axis=0))*1.55+.36
        rgba=np.zeros((h,w,4),dtype=np.uint8)
        rgba[:,:,:3]=np.array([84,87,83])+borda.clip(0,1)[...,None]*np.array([139,123,97])
        rgba[:,:,3]=(np.floor(np.clip(dens*3.36-.19,0,.88)*21)*12).astype('uint8')
        folha.alpha_composite(Image.fromarray(rgba),(i*w,0))
    folha.save(pasta/'fumaca-estacao.png',optimize=True)

    w,h,n=44,22,16
    yy,xx=np.mgrid[:h,:w]
    folha=Image.new('RGBA',(w*n,h))
    for i in range(n):
        dens=np.zeros((h,w))
        t=i/(n-1)
        for k in range(5):
            d=t-k*.08
            if d<=0:
                continue
            x=39-33*d
            y=11+6*d-4*d*d
            r=1.3+6*d
            dens=np.maximum(dens,np.exp(-((xx-x)/r)**2-((yy-y)/(r*.46+.63))**2)*(1-d)**1.1)
        rgba=np.zeros((h,w,4),dtype=np.uint8)
        rgba[:,:,:3]=[181,175,147]
        rgba[:,:,3]=(dens*np.sin(t*math.pi)*174).clip(0,255).astype('uint8')
        folha.alpha_composite(Image.fromarray(rgba),(i*w,0))
    folha.save(pasta/'vapor-estacao.png',optimize=True)


def chama(pasta):
    """Seis quadros por estágio, na mesma grade da fogueira do site."""
    largura,altura=40,48
    folha=Image.new('RGBA',(largura*6,altura*8))
    yy,xx=np.mgrid[:altura,:largura]
    paletas=[
        ('#a24130','#d77636','#fff2ad'),
        ('#a33826','#fc7a33','#fff1a2'),
        ('#aa3929','#fa8234','#fff5ac'),
        ('#b3442c','#ffa044','#fff4b6'),
        ('#a33022','#fa823a','#fff8ba'),
        ('#244592','#60cfea','#e9fff4'),
        ('#653c9b','#c28aeb','#f9d8fc'),
        ('#aa442e','#ffc34b','#ffffc3'),
    ]
    for linha,paleta in enumerate(paletas):
        tons=np.rint(np.array([arte.hexa(c) for c in paleta])*255).astype('uint8')
        for quadro in range(6):
            fase=quadro*math.tau/6
            pixels=np.zeros((altura,largura,4),dtype=np.uint8)
            if linha==0:
                for j,x in enumerate((14,20,26)):
                    if (quadro+j)%3:
                        pixels[37,x]=(*tons[1],173)
            else:
                for j,(x,base,inclinação) in enumerate([(8,37,-.26),(14,38,-.12),(20,37,.065),(26,38,.20),(32,37,.32)]):
                    pico=(10+linha*2+(7 if j==2 else 0))*((.74 if j in (0,4) else 1))
                    pico+=math.sin(fase+j*1.9)*3.4
                    prof=(base-yy)/pico
                    eixo=x+inclinação*(base-yy)+np.sin(fase+prof*5+j)*1.8*prof**2
                    esp=(2.5+(j==2))*(1-np.clip(prof,0,1))**.68+.34
                    d=np.abs(xx-eixo)/esp
                    m=(prof>=0)&(prof<1)&(d<1)
                    fogo=np.where((d<.43)&(prof<.65),2,np.where((d<.83)&(prof<.92),1,0))
                    pixels[m,:3]=tons[fogo[m]]
                    pixels[m,3]=np.where(d[m]<.86,255,192)
                    azul=m & (yy>=base-2) & (d<.74)
                    pixels[azul,:3]=[101,162,174]
                    base_quente=m & (yy==base-2) & (d<.32)
                    pixels[base_quente,:3]=[223,225,178]
                    for k in range(3):
                        ys=int(base-pico-2-(quadro+2*k+j)%9)
                        xs=int(x+inclinação*pico+2*math.sin(k+j*2+fase))
                        if 0<=ys<altura and 0<=xs<largura:
                            pixels[ys,xs]=(*tons[1],102+21*k)
            folha.alpha_composite(Image.fromarray(pixels),(quadro*largura,linha*altura))
    folha.save(pasta/'chama-estacao.png',optimize=True)


def chuva(pasta):
    """Uma textura periódica em dois planos, com gotas iluminadas perto das lâmpadas."""
    textura=arte.Camada()
    rng=np.random.default_rng(427)
    for i in range(510):
        x,y=int(rng.integers(0,W)),int(rng.integers(0,H))
        comprimento=int(rng.integers(3,9))+(i%17==0)*4
        claro=max(math.exp(-(((x-cx)/raio)**2+((y-cy)/(raio*.62))**2))
                  for cx,cy,raio in [(242,148,45),(325,89,28),(407,77,34),(98,74,30)])
        cor=arte.hexa('#a8cfd8')*(1-claro)+arte.hexa('#ffd4ae')*claro
        for j in range(comprimento):
            opacidade=(.13+claro*.43)*(.52+.48*(j+1)/comprimento)
            textura.p((x-j//3)%W,(y+j)%H,cor,opacidade)
    Image.fromarray(np.rint(textura.c*255).astype('uint8')).save(pasta/'chuva-estacao.png',optimize=True)


def main():
    p=argparse.ArgumentParser()
    p.add_argument('--pasta',type=Path,default=RAIZ/'public/pixel/inicio')
    p.add_argument('--amostra',action='store_true')
    args=p.parse_args()
    args.pasta.mkdir(parents=True,exist_ok=True)
    for hora in (('noite',) if args.amostra else ('manha','tarde','noite')):
        im=pintar(hora)
        for larg in (1440,960):
            nome=f'cena-estacao-{hora}'+('' if larg==1440 else '-960')+'.webp'
            destino=args.pasta/nome
            im.resize((larg,larg*5//12),Image.Resampling.LANCZOS).save(destino,quality=86 if larg==1440 else 83,method=6)
            print(f'{nome}: {destino.stat().st_size//1024} KB',flush=True)
    if not args.amostra:
        fumaca(args.pasta)
        chama(args.pasta)
        chuva(args.pasta)
        dados={'fogo':FOGO,'mascote':MASCOTE,'gato':GATO,
               'coruja':[{'x':x,'y':y} for x,y in CORUJA],
               'vapor':{'x':VALVULA[0],'y':VALVULA[1],'sino':SINO,'chamine':CHAMINE,
                        'quadroFumaca':[68,43,19,38],'quadroVapor':[44,22,39,11]}}
        Path(__file__).with_name('cena-estacao.json').write_text(json.dumps(dados,indent=2,ensure_ascii=False)+'\n')


if __name__=='__main__':
    main()
