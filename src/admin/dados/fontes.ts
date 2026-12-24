import type {Pessoa,Dia} from "../pessoas";
import type {Relato} from "../triagem";
import type {NotaRecente,ResumoNota} from "../../treino/notasComentario";
import {ehPlano,type IdPlano} from "./dinheiro";

/**
 * Tudo o que o painel lê do servidor passa por aqui. O contrato completo, para quem escreve as funções, está em
 * docs/admin/CONTRATO-FONTES.md. Função que ainda não existe vira "ausente"; resposta fora do contrato vira "falha".
 * Nunca há valor de reserva: a tela diz que não sabe.
 */
export type Assinante={
  id:string;conta:string;nome:string|null;email:string|null;plano:IdPlano;
  situacao:"ativa"|"cancelada"|"atrasada"|"vencida"|"pendente"|"recusada";
  meio:"cartao"|"pix"|null;centavos:number;inicio:string;vence:string|null;renova:boolean;cancelada:string|null;motivo:string|null;
};
export type Cobranca={
  id:string;conta:string|null;nome:string|null;email:string|null;plano:IdPlano|null;centavos:number;devolvidos:number;
  situacao:"aprovada"|"pendente"|"recusada"|"estornada"|"contestada";meio:"cartao"|"pix"|null;
  criada:string;paga:string|null;primeira:boolean;motivo:string|null;
};
export type AvisoPagamento={
  id:string;tipo:string;recurso:string|null;recebido:string;processado:string|null;
  situacao:"processado"|"ignorado"|"pendente"|"erro";erro:string|null;conta:string|null;nome:string|null;
};
/** O que cada conta mostra hoje: acesso pago, cortesia, teste, presença, limite, última compra em aberto e ritmo. */
export type Sinal={
  conta:string;plano:IdPlano|null;ate:string|null;renova:boolean;venceu:string|null;
  especial:"cortesia"|"teste"|null;especial_ate:string|null;visto:string|null;oculto:boolean;usadas:number;bateu:boolean;
  compra:string|null;compra_meio:"cartao"|"pix"|null;compra_plano:IdPlano|null;compra_centavos:number|null;compra_estado:string|null;compra_expira:string|null;
  semana:number;anterior:number;mes:number;
};
export type EstudoDoDia={
  dia:string;horas:{hora:number;hoje:number;ontem:number;semana:number}[];
  ontem:{estudaram:number;respostas:number;cadastros:number};
  estudaram:{conta:string;inicio:string;fim:string;respostas:number;questoes:number;avaliadas:number;certas:number}[];
};
export type Decisao={id:number;aviso:string;decisao:"conferido"|"ignorado"|"reaberto";nota:string|null;quando:string;autor:string|null};
export type Divergencia={tipo:string;conta:string|null;nome:string|null;referencia:string|null;em:string|null};
export type EmailEnviado={
  id:string;modelo:string;assunto:string;para:string|null;conta:string|null;criado:string;
  situacao:"fila"|"enviado"|"entregue"|"devolvido"|"falhou"|"reclamado";erro:string|null;
};
export type Configuracao={pagamentos_ativos:boolean;limite_ativo:boolean;limite_diario:number|null;atualizado:string|null};
export type UsoServidor={
  medido:string;banco_bytes:number;arquivos_bytes:number;contas:number;ativas_30_dias:number;
  limites:{banco_bytes:number|null;arquivos_bytes:number|null;ativas:number|null};
  tabelas:{nome:string;bytes:number;linhas:number}[];baldes:{nome:string;arquivos:number;bytes:number}[];
};
export type Permanencia={
  semanas:{inicio:string;contas:number;voltaram:(number|null)[]}[];
  origens:{origem:string;contas:number}[];
  horas:{dia:number;hora:number;respostas:number}[];
};
/** A central de cartas: a chave geral, o envio do dia e o que ainda pede atenção. */
export type CartasPainel={
  ligado:boolean;convites:boolean;visto:string|null;mudou:string|null;hoje:string;
  envios:{dia:string;pausado:boolean;criado:string;contagem:Partial<Record<EstadoCarta,number>>}[];
  itens:{id:string;conta:string;nome:string|null;tipo:string;assunto:string;estado:EstadoCarta;motivo:string|null;automatica:boolean;atualizado:string}[];
};
export type EstadoCarta="pendente"|"processando"|"enviado"|"adiado"|"falhou"|"incerto";
export type Fontes={
  pessoas:Pessoa[];dias:Dia[];relatos:Relato[];notas:ResumoNota[];
  assinantes:Assinante[];cobrancas:Cobranca[];avisosPagamento:AvisoPagamento[];
  sinais:Sinal[];agora:EstudoDoDia;decisoes:Decisao[];auditoria:Divergencia[];
  emailsHoje:EmailEnviado[];emailsHistorico:EmailEnviado[];cartas:CartasPainel;
  configuracao:Configuracao;uso:UsoServidor;permanencia:Permanencia;
}&FontesGestao;
/** Crescimento, metas, conteúdo e ajustes (migrações 20261224070000 a 20261224072000). */
type FontesGestao={
  jornada:{dias:{dia:string;pessoas:number;respostas:number}[];contas:{conta:string;primeira:string|null;decima:string|null;ultima:string|null;cartoes:number}[]};
  desempenho:{questao:string;pessoas:number;acertos:number;agora:number}[];
  metas:{mes:string;cadastros:number|null;assinaturas:number|null;recebido:number|null;ativos:number|null;mensal:number|null;editado:string}[];
  anotacoes:{id:number;dia:string;texto:string}[];
  foraPublico:{conta:string;motivo:string|null;marcada:string}[];
  notasRelatos:{relato:number;nota:string;mudou:string}[];
  avaliacoes:(NotaRecente&{usuario:string|null})[];
  acesso:Acesso&{atualizado:string;antigas_antes:string|null;antigas_ate:string|null;antigas:number;mudancas:{em:string;autor:string|null;antes:Acesso;depois:Acesso}[]};
  planoServidor:{plano:"free"|"pro"|null;mudou:string|null};
};
export type Acesso={vendas:boolean;limite:boolean;questoes:number;flashcards:number};
export type IdFonte=keyof Fontes;
export type Leitura<T>={estado:"pronto";dados:T}|{estado:"ausente"|"restrito"|"falha"};

export type Teste=(v:unknown)=>boolean;
const cadeia:Teste=v=>typeof v==="string";
const logico:Teste=v=>typeof v==="boolean";
const contagem:Teste=v=>Number.isSafeInteger(v)&&(v as number)>=0;
const instante:Teste=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const dia:Teste=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v));
const plano:Teste=ehPlano;
const ou=(t:Teste):Teste=>v=>v===null||t(v);
const um=(...opcoes:string[]):Teste=>v=>opcoes.includes(v as string);
const lista=(t:Teste):Teste=>v=>Array.isArray(v)&&v.every(t);
const forma=(campos:Record<string,Teste>):Teste=>v=>!!v&&typeof v==="object"&&!Array.isArray(v)&&
  Object.entries(campos).every(([k,t])=>t((v as Record<string,unknown>)[k]));

const meio=ou(um("cartao","pix"));
const estadosCarta=["pendente","processando","enviado","adiado","falhou","incerto"];
const email=lista(forma({id:cadeia,modelo:cadeia,assunto:cadeia,para:ou(cadeia),conta:ou(cadeia),criado:instante,
  situacao:um("fila","enviado","entregue","devolvido","falhou","reclamado"),erro:ou(cadeia)}));

/** As mesmas conferências servem para a ficha, que lê uma conta por vez (ficha.ts). */
export const confere={cadeia,logico,contagem,instante,dia,plano,meio,ou,um,lista,forma};
const acesso=forma({vendas:logico,limite:logico,questoes:contagem,flashcards:contagem});

export const definicoes:Record<IdFonte,{funcao:string;argumentos?:Record<string,unknown>;valida:Teste}>={
  pessoas:{funcao:"ped_estudo_admin",argumentos:{modo:"pessoas"},valida:lista(forma({id:cadeia,nome:ou(cadeia),email:ou(cadeia),cadastro:instante,
    equipe:logico,teste:v=>v===undefined||logico(v),confirmado:logico,copia:logico,hoje:contagem,semana:contagem,dias:contagem,tentativas:contagem,questoes:contagem,
    corrigidas:contagem,acertos:contagem,avaliadas:contagem,certas:contagem}))},
  dias:{funcao:"ped_estudo_admin",argumentos:{modo:"dias"},valida:lista(forma({dia,cadastros:contagem,acessos:contagem}))},
  relatos:{funcao:"ped_relatos_admin",argumentos:{acao:"listar"},valida:lista(forma({situacao:cadeia,questao:cadeia}))},
  notas:{funcao:"ped_notas_comentarios_admin",valida:lista(forma({id_questao:cadeia}))},
  assinantes:{funcao:"ped_assinantes_admin",valida:lista(forma({id:cadeia,conta:cadeia,nome:ou(cadeia),email:ou(cadeia),plano,
    situacao:um("ativa","cancelada","atrasada","vencida","pendente","recusada"),meio,centavos:contagem,inicio:instante,vence:ou(instante),
    renova:logico,cancelada:ou(instante),motivo:ou(cadeia)}))},
  cobrancas:{funcao:"ped_cobrancas_admin",valida:lista(v=>forma({id:cadeia,conta:ou(cadeia),nome:ou(cadeia),email:ou(cadeia),plano:ou(plano),
    centavos:contagem,devolvidos:contagem,situacao:um("aprovada","pendente","recusada","estornada","contestada"),meio,criada:instante,
    paga:ou(instante),primeira:logico,motivo:ou(cadeia)})(v)&&(v as Cobranca).devolvidos<=(v as Cobranca).centavos)},
  avisosPagamento:{funcao:"ped_avisos_pagamento_admin",valida:lista(forma({id:cadeia,tipo:cadeia,recurso:ou(cadeia),recebido:instante,
    processado:ou(instante),situacao:um("processado","ignorado","pendente","erro"),erro:ou(cadeia),conta:ou(cadeia),nome:ou(cadeia)}))},
  sinais:{funcao:"ped_sinais_admin",valida:lista(forma({conta:cadeia,plano:ou(plano),ate:ou(instante),renova:logico,venceu:ou(instante),
    especial:ou(um("cortesia","teste")),especial_ate:ou(instante),visto:ou(instante),oculto:logico,usadas:contagem,bateu:logico,compra:ou(instante),compra_meio:meio,
    compra_plano:ou(plano),compra_centavos:ou(contagem),compra_estado:ou(cadeia),compra_expira:ou(instante),semana:contagem,anterior:contagem,mes:contagem}))},
  agora:{funcao:"ped_agora_admin",valida:forma({dia,horas:lista(forma({hora:contagem,hoje:contagem,ontem:contagem,semana:contagem})),
    ontem:forma({estudaram:contagem,respostas:contagem,cadastros:contagem}),
    estudaram:lista(forma({conta:cadeia,inicio:instante,fim:instante,respostas:contagem,questoes:contagem,avaliadas:contagem,certas:contagem}))})},
  decisoes:{funcao:"ped_avisos_decisoes_admin",valida:lista(forma({id:contagem,aviso:cadeia,decisao:um("conferido","ignorado","reaberto"),nota:ou(cadeia),quando:instante,autor:ou(cadeia)}))},
  auditoria:{funcao:"ped_auditoria_pagamentos_admin",valida:lista(forma({tipo:cadeia,conta:ou(cadeia),nome:ou(cadeia),referencia:ou(cadeia),em:ou(instante)}))},
  emailsHoje:{funcao:"ped_emails_admin",argumentos:{modo:"hoje"},valida:email},
  emailsHistorico:{funcao:"ped_emails_admin",argumentos:{modo:"historico"},valida:email},
  cartas:{funcao:"ped_cartas_admin",argumentos:{acao:"estado"},valida:forma({ligado:logico,convites:logico,visto:ou(instante),mudou:ou(instante),hoje:dia,
    envios:lista(forma({dia,pausado:logico,criado:instante,contagem:v=>!!v&&typeof v==="object"&&Object.entries(v).every(([k,n])=>estadosCarta.includes(k)&&contagem(n))})),
    itens:lista(forma({id:cadeia,conta:cadeia,nome:ou(cadeia),tipo:cadeia,assunto:cadeia,estado:um(...estadosCarta),motivo:ou(cadeia),automatica:logico,atualizado:instante}))})},
  configuracao:{funcao:"ped_config_comercial_admin",valida:forma({pagamentos_ativos:logico,limite_ativo:logico,limite_diario:ou(contagem),atualizado:ou(instante)})},
  uso:{funcao:"ped_uso_supabase_admin",valida:forma({medido:instante,banco_bytes:contagem,arquivos_bytes:contagem,contas:contagem,ativas_30_dias:contagem,
    limites:forma({banco_bytes:ou(contagem),arquivos_bytes:ou(contagem),ativas:ou(contagem)}),
    tabelas:lista(forma({nome:cadeia,bytes:contagem,linhas:contagem})),baldes:lista(forma({nome:cadeia,arquivos:contagem,bytes:contagem}))})},
  permanencia:{funcao:"ped_crescimento_admin",valida:forma({semanas:lista(forma({inicio:dia,contas:contagem,voltaram:lista(ou(contagem))})),
    origens:lista(forma({origem:cadeia,contas:contagem})),
    horas:lista(forma({dia:v=>contagem(v)&&(v as number)<7,hora:v=>contagem(v)&&(v as number)<24,respostas:contagem}))})},
  jornada:{funcao:"ped_jornada_admin",valida:forma({dias:lista(forma({dia,pessoas:contagem,respostas:contagem})),
    contas:lista(forma({conta:cadeia,primeira:ou(instante),decima:ou(instante),ultima:ou(instante),cartoes:contagem}))})},
  desempenho:{funcao:"ped_desempenho_questoes_admin",valida:lista(v=>forma({questao:cadeia,pessoas:contagem,acertos:contagem,agora:contagem})(v)&&
    (v as {acertos:number;pessoas:number}).acertos<=(v as {pessoas:number}).pessoas)},
  metas:{funcao:"ped_metas_admin",valida:lista(forma({mes:v=>typeof v==="string"&&/^\d{4}-\d{2}$/.test(v),cadastros:ou(contagem),assinaturas:ou(contagem),
    recebido:ou(contagem),ativos:ou(contagem),mensal:ou(contagem),editado:instante}))},
  anotacoes:{funcao:"ped_anotacoes_admin",valida:lista(forma({id:contagem,dia,texto:cadeia}))},
  foraPublico:{funcao:"ped_fora_publico_admin",valida:lista(forma({conta:cadeia,motivo:ou(cadeia),marcada:instante}))},
  notasRelatos:{funcao:"ped_relatos_notas_admin",valida:lista(forma({relato:contagem,nota:cadeia,mudou:instante}))},
  avaliacoes:{funcao:"ped_avaliacoes_comentario_admin",valida:lista(forma({id_questao:cadeia,atualizado_em:instante}))},
  acesso:{funcao:"ped_acesso_admin",valida:v=>acesso(v)&&forma({atualizado:instante,antigas_antes:ou(instante),antigas_ate:ou(instante),antigas:contagem,
    mudancas:lista(forma({em:instante,autor:ou(cadeia),antes:acesso,depois:acesso}))})(v)},
  planoServidor:{funcao:"ped_servidor_plano_admin",valida:forma({plano:ou(um("free","pro")),mudou:ou(instante)})}
};

export type Consulta=(funcao:string,argumentos?:Record<string,unknown>)=>PromiseLike<{data:unknown;error:{code?:string}|null}>;
/** PGRST202: o servidor não conhece a função. 42883: ela existe, mas chama outra que não existe. */
const faltando=["PGRST202","42883"];

export async function lerFonte<K extends IdFonte>(id:K,consultar:Consulta):Promise<Leitura<Fontes[K]>>{
  const {funcao,argumentos,valida}=definicoes[id];
  try{
    const {data,error}=await consultar(funcao,argumentos);
    if(error)return {estado:error.code==="42501"?"restrito":faltando.includes(error.code??"")?"ausente":"falha"};
    return valida(data)?{estado:"pronto",dados:data as Fontes[K]}:{estado:"falha"};
  }catch{return {estado:"falha"}}
}
