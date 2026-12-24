import {useEffect,useRef,useState} from "react";
import {Mail} from "lucide-react";
import {Cabeca,Interruptor} from "./MinhaPagina";
import {CATEGORIAS,preferenciasEmail,type Categoria,type Preferencias} from "./emails";

/** Os tipos de e-mail que a pessoa quer receber (do Orto, Conta.tsx). Enquanto o servidor não tem as cartas, nada aparece. */
export function PreferenciasEmail(){
  const [prefs,definir]=useState<Preferencias|null>(null),[ocupada,aguardar]=useState(false),[aviso,avisar]=useState<{texto:string;erro?:boolean}|null>(null);
  const vivo=useRef(true);
  useEffect(()=>{
    vivo.current=true;
    void preferenciasEmail().then(p=>{if(vivo.current)definir(p)});
    return ()=>{vivo.current=false};
  },[]);
  if(!prefs)return null;
  async function mudar(c:Categoria,ligado:boolean){
    if(ocupada)return;
    const antes=prefs;
    aguardar(true);avisar(null);definir({...prefs!,[c]:ligado});
    const p=await preferenciasEmail({[c]:ligado});
    if(!vivo.current)return;
    aguardar(false);definir(p??antes);
    avisar(p?{texto:"Preferência salva na sua conta."}:{texto:"Não foi possível salvar. Confira a conexão e tente de novo.",erro:true});
  }
  return <section id="cad-emails" tabIndex={-1} className="cad-cartao" aria-busy={ocupada}>
    <Cabeca icone={Mail} titulo="E-mails" texto="O que você quer receber do Ped Questões. Vale para a conta, em qualquer aparelho."/>
    <div className="cad-prefs">{(Object.keys(CATEGORIAS) as Categoria[]).map(c=><Interruptor key={c} ligado={prefs[c]} aoMudar={v=>void mudar(c,v)} detalhe={CATEGORIAS[c][1]}>{CATEGORIAS[c][0]}</Interruptor>)}</div>
    <p className="cad-nota">Confirmações de compra, cancelamento, senha e respostas do suporte chegam sempre.</p>
    <p role={aviso?.erro?"alert":"status"}>{aviso?.texto}</p>
  </section>;
}
