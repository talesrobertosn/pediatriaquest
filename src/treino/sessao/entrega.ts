import type {Estado} from "./motor";

// Aceitar a entrega já registrada por outra aba, inclusive ao voltar de suspensão.
export function entregaMaisRecente(atual:Estado,salvo:Estado|null){
  if(!salvo||salvo.assinatura!==atual.assinatura||!salvo.itens||atual.fim)return false;
  if(salvo.fim)return true;
  return Object.keys(salvo.itens).some(id=>salvo.itens[id]?.enviada&&!atual.itens[id]?.enviada);
}

const ESPERA_MAXIMA_MS=5000;

// O navegador serializa transações de escrita na mesma coleção entre abas.
// Basta ler uma chave vazia dentro da transação. Nenhum dado de estudo vai
// para o IndexedDB. A conferência e a gravação locais devem ser síncronas.
function enfileirarLocalmente(executar:()=>void){
  return new Promise<void>((resolve,reject)=>{
    // Uma abertura pode ficar atrás de outra operação bloqueada sem disparar
    // erro. Expirar a espera não autoriza executar fora da fila.
    let encerrada=false;
    const espera=window.setTimeout(()=>{
      encerrada=true;
      reject(new Error("Tempo de espera pela fila de entrega esgotado"));
    },ESPERA_MAXIMA_MS);
    function iniciar(){
      if(encerrada)return;
      encerrada=true;
      window.clearTimeout(espera);
      try{executar();resolve()}catch(erro){reject(erro)}
    }
    // Se o navegador também negar IndexedDB, mantenha o acesso local anterior.
    try{
      const abrir=indexedDB.open("ped-fila-entregas",1);
      abrir.onupgradeneeded=()=>abrir.result.createObjectStore("fila");
      abrir.onerror=iniciar;
      abrir.onsuccess=()=>{
        const banco=abrir.result;
        if(encerrada){banco.close();return}
        try{
          const transacao=banco.transaction("fila","readwrite");
          transacao.onabort=iniciar;
          transacao.objectStore("fila").get(0).onsuccess=iniciar;
        }catch{iniciar()}
        finally{banco.close()}
      };
    }catch{iniciar()}
  });
}

export function entregarUmaVez(chave:string,executar:()=>void){
  if(!navigator.locks)return enfileirarLocalmente(executar);
  // Retire o pedido da fila nativa. Abandonar só a espera deixaria o
  // navegador executar a entrega antiga quando a outra aba soltasse a chave.
  const controle=new AbortController();
  const espera=window.setTimeout(()=>controle.abort(),ESPERA_MAXIMA_MS);
  return navigator.locks.request("ped:entrega:"+chave,{signal:controle.signal},executar)
    .finally(()=>window.clearTimeout(espera));
}

// A aba pode receber os dois eventos juntos e encontrar o relógio já retomado.
export function pausaMaisRecente(atual:Estado,salvo:Estado){
  if(atual.fim||salvo.fim||!atual.limite||atual.assinatura!==salvo.assinatura||
     !atual.assinatura.startsWith("simulado:"))return false;
  if(atual.criada!==salvo.criada)return false;
  if(salvo.pausaEm!==atual.pausaEm)return (salvo.pausaEm??0)>(atual.pausaEm??0);
  // Compatibilidade com sessões sem marcador. Não deixar uma cópia antiga desfazer uma pausa.
  return salvo.pausada!==atual.pausada&&salvo.inicio>atual.inicio&&salvo.decorrido>=atual.decorrido;
}

// Uma pausa recusada só existe nesta tela. Se a cópia persistida mudou,
// tentar de novo não pode devolver o relógio e a posição ao estado antigo.
export function mudouDurantePausaLocal(atual:Estado,base:string|null,salvo:Estado){
  return base!==null&&atual.pausada&&!atual.fim&&atual.assinatura===salvo.assinatura&&
    atual.criada===salvo.criada&&JSON.stringify(salvo)!==base;
}

export function tempoSalvoMaisRecente(atual:Estado,salvo:Estado){
  return !atual.fim&&!atual.pausada&&!!atual.limite&&atual.assinatura.startsWith("simulado:")&&
    atual.assinatura===salvo.assinatura&&atual.criada===salvo.criada&&
    (salvo.ocultadaEm??0)>(atual.ocultadaEm??0)&&salvo.decorrido>atual.decorrido;
}

// A página que está saindo não deve substituir uma edição feita em outra aba.
export function podeSalvarAoOcultar(atual:Estado,salvo:Estado|null){
  return !atual.fim&&!atual.pausada&&!!atual.limite&&atual.assinatura.startsWith("simulado:")&&
    !!salvo&&JSON.stringify(atual)===JSON.stringify(salvo);
}

export function posicaoMaisRecente(atual:Estado,salvo:Estado){
  return !atual.fim&&!salvo.fim&&!atual.pausada&&!salvo.pausada&&
    !!atual.limite&&atual.limite===salvo.limite&&atual.assinatura.startsWith("simulado:")&&
    atual.assinatura===salvo.assinatura&&atual.criada===salvo.criada&&
    atual.pausaEm===salvo.pausaEm&&salvo.decorrido>=atual.decorrido&&
    (salvo.posicaoEm??0)>(atual.posicaoEm??0);
}
