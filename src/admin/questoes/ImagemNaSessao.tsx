import {useEffect,useState} from "react";
import {Janela} from "../../treino/sessao/Leitura";
import type {Questao} from "../../treino/tipos";
import {destinos} from "./formulario";
import {JanelaImagem} from "./JanelaImagem";
import {abrirQuestao,formularioDe,salvarFigura,type Aberta} from "./servico";

/** "Adicionar imagem" no pé da questão: envia, põe no ponto escolhido e salva, sem sair da sessão. */
export default function ImagemNaSessao({q,fechar}:{q:Questao;fechar:()=>void}){
  const [aberta,abrir]=useState<Aberta>();
  const [erro,falhar]=useState("");
  useEffect(()=>{
    let vivo=true;
    abrirQuestao(q.id).then(a=>{if(vivo) abrir(a)}).catch(e=>{if(vivo) falhar(e instanceof Error?e.message:"Não deu para abrir a questão.")});
    return ()=>{vivo=false};
  },[q.id]);
  if(!aberta) return <Janela titulo="Adicionar imagem" fechar={fechar}><p role={erro?"alert":"status"}>{erro||"Abrindo a questão…"}</p></Janela>;
  return <JanelaImagem q={q} destinos={destinos(formularioDe(aberta),aberta.original)} acao="Colocar e salvar" fechar={fechar}
    confirmar={(destino,figura)=>salvarFigura(aberta,destino,figura)}/>;
}
