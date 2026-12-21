import { Personagem } from "../componentes/Personagem";

export const NaoEncontrada = () => (
  <div className="pagina estreita nao-encontrada">
    <Personagem quem="pepe" movimento="esconde" tamanho={200} />
    <h1>Página não encontrada</h1>
    <p className="lide">Este endereço não existe no Ped Questões.</p>
    <p><a className="botao principal" href="#/">Voltar ao início</a></p>
  </div>
);
