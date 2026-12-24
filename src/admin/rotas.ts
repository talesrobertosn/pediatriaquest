import {texto} from "./indicadores";

/** As partes do painel. O id é o que aparece no endereço: "#/admin/<id>". A primeira abre em "#/admin". */
export const partes=[
  {id:"comando",area:"agora",nome:"Agora",pergunta:"O que aconteceu hoje e o que pede a sua atenção?",busca:"início visão geral painel gráfico acessos cadastros"},
  {id:"usuarios",area:"pessoas",nome:"Pessoas",pergunta:"Quem está no Ped Questões e como cada pessoa estuda?",busca:"usuários contas ficha nome e-mail exportar CSV"},
  {id:"crescimento",area:"crescimento",nome:"Crescimento",pergunta:"Quantas pessoas chegam, começam a estudar e continuam?",busca:"cadastros funil etapa prova semana retenção origem"},
  {id:"assinantes",area:"assinantes",nome:"Assinantes",pergunta:"Quem assina, em que plano e até quando?",busca:"assinaturas planos renovação cancelamento cortesia"},
  {id:"financeiro",area:"financeiro",nome:"Resumo",pergunta:"Quanto entrou e quanto valem os planos ativos?",busca:"receita dinheiro recebido faturamento mês"},
  {id:"metas",area:"financeiro",nome:"Metas",pergunta:"No ritmo de agora, onde o mês termina?",busca:"objetivo projeção ritmo"},
  {id:"extrato",area:"financeiro",nome:"Extrato",pergunta:"Quais cobranças foram pagas, recusadas ou devolvidas?",busca:"cobranças pagamentos pix cartão estorno"},
  {id:"pagamentos",area:"financeiro",nome:"Avisos do Mercado Pago",pergunta:"O que o Mercado Pago avisou e o que ficou sem resolver?",busca:"webhook eventos erro pagamento"},
  {id:"notas",area:"conteudo",nome:"Relatos e avaliações",pergunta:"O que os estudantes apontaram nas questões e nos comentários?",busca:"notas comentário faixa prioridade triagem visto resolvido erro mensagem"},
  {id:"questoes",area:"conteudo",nome:"Editar questões",pergunta:"Quais provas estão no site e o que falta corrigir?",busca:"histórico edições acervo catálogo TEP discursivas gabaritos imagem"},
  {id:"simulados",area:"conteudo",nome:"Simulados",pergunta:"Qual é o próximo simulado e como ele está montado?",busca:"sorteio edição mensal prova temas nacional"},
  {id:"emails",area:"emails",nome:"Hoje",pergunta:"Quem pode receber uma carta hoje e o que já saiu?",busca:"envio Resend fila cartas iniciar pausar retomar"},
  {id:"historico",area:"emails",nome:"Histórico",pergunta:"O que já foi enviado e para quem?",busca:"e-mails enviados registro entrega devolvido"},
  {id:"modelos",area:"emails",nome:"Modelos e regras",pergunta:"Como é cada e-mail, quem recebe e o que está ligado?",busca:"cartas confirmar cadastro senha convite prévia chave ligar desligar versões"},
  {id:"ajustes",area:"ajustes",nome:"Acesso e pagamentos",pergunta:"O que está aberto, o que é pago e quanto custa?",busca:"configuração preços limite gratuito"},
  {id:"aviso",area:"ajustes",nome:"Aviso no topo",pergunta:"Qual recado aparece no alto do site?",busca:"comunicação mensagem faixa novidade"},
  {id:"exportar",area:"ajustes",nome:"Exportar dados",pergunta:"Que dados você quer levar para uma planilha?",busca:"CSV baixar arquivo"},
  {id:"supabase",area:"ajustes",nome:"Uso do Supabase",pergunta:"Quanto espaço o banco e os arquivos ocupam?",busca:"servidor armazenamento tabelas limite"}
] as const;
export type Parte=(typeof partes)[number];
export type IdParte=Parte["id"];
export type IdArea=Parte["area"];

export const areas:{id:IdArea;nome:string;grupo:string}[]=[
  {id:"agora",nome:"Agora",grupo:"Hoje"},
  {id:"pessoas",nome:"Pessoas",grupo:"Hoje"},
  {id:"crescimento",nome:"Crescimento",grupo:"Negócio"},
  {id:"assinantes",nome:"Assinantes",grupo:"Negócio"},
  {id:"financeiro",nome:"Financeiro",grupo:"Negócio"},
  {id:"conteudo",nome:"Conteúdo",grupo:"Conteúdo e contato"},
  {id:"emails",nome:"E-mails",grupo:"Conteúdo e contato"},
  {id:"ajustes",nome:"Ajustes",grupo:"Sistema"}
];
export const grupos=[...new Set(areas.map(a=>a.grupo))].map(nome=>({nome,areas:areas.filter(a=>a.grupo===nome)}));
export const partesDe=(area:IdArea)=>partes.filter(p=>p.area===area);

/** Nomes que alguém pode ter guardado, do Orto ou de versões anteriores. */
const apelidos:Record<string,IdParte>={
  agora:"comando",inicio:"comando",pessoas:"usuarios",assinaturas:"assinantes",receita:"financeiro",cobrancas:"extrato",
  eventos:"pagamentos",conteudo:"notas",relatos:"notas",avaliacoes:"notas",avisos:"aviso",prontas:"emails",envios:"historico",catalogo:"modelos",configuracoes:"ajustes"
};

/** Lê a rota já separada ("admin", parte, detalhe). Endereço desconhecido abre Agora. */
export function lerRota(rota:readonly string[]):{parte:Parte;detalhe:string}{
  const pedida=rota[1]??"";
  const id=Object.hasOwn(apelidos,pedida)?apelidos[pedida]:pedida;
  const parte=partes.find(p=>p.id===id);
  return parte?{parte,detalhe:["usuarios","questoes"].includes(id)?rota.slice(2).join("/"):""}:{parte:partes[0],detalhe:""};
}
export const enderecoDe=(id:IdParte,detalhe?:string)=>"#/admin"+(id==="comando"?"":"/"+id)+(detalhe?"/"+encodeURIComponent(detalhe):"");
export const linkDaPessoa=(id:string)=>enderecoDe("usuarios",id);

export function buscarPartes(busca:string){
  const termos=texto(busca).split(/\s+/);
  return partes.filter(p=>{
    const linha=texto([p.nome,areas.find(a=>a.id===p.area)!.nome,p.pergunta,p.busca].join(" "));
    return termos.every(t=>linha.includes(t));
  });
}
