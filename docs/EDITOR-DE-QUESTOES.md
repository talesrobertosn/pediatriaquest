# Editor de questões

Como o Orto administra as questões, o que existe ao redor delas e o que já veio para o Ped. Levantado no código do
Orto em 22/12/2026, só para leitura.

## 1. Como o Orto faz

**Fluxo.** No pé da questão corrigida, o administrador vê dois atalhos: "Adicionar imagem ao comentário" e "Editar
questão". O primeiro abre uma janela que aceita colar, arrastar ou escolher a imagem, pede a legenda e salva ali
mesmo. O segundo leva ao painel, onde ficam enunciado, alternativas, gabarito, classificação, comentário e imagens,
com prévia ao lado. O painel também esconde ou apaga uma questão, desfaz a edição e lista as já editadas.

**Imagem.** Antes de enviar, o navegador reduz a imagem (até 1800 px no maior lado) e converte para WebP. Ela vai para
o bucket público `questoes`.

**Onde a edição mora.** Tabela `public.questoes_edicoes`, com uma linha por questão, a questão inteira em JSON, a data
e o autor. Guarda só a última edição: não há histórico de versões.

**Quem pode.** Todos leem o que está publicado. Gravar e desfazer passam por funções do banco que conferem se a conta é de
administrador, e o bucket segue a mesma regra. Esconder o botão na tela é só conforto: quem barra é o banco.

**Como se sobrepõe ao arquivo.** O acervo sai do arquivo estático. Ao abrir, o site pede as edições com prazo de 3
segundos e troca as questões editadas. Se o servidor não responde, vale o arquivo. O texto editado só sai junto da questão pedida,
não na lista geral.

## 2. O que o Orto tem ao redor das questões

| Recurso | No Ped? | Decisão | Observação |
|---|---|---|---|
| Atalhos de administrador no pé da questão | Agora sim | Feito | Aparecem só após a correção |
| Janela de imagem (colar, arrastar, escolher) | Agora sim | Feito | Com legenda de fonte obrigatória |
| Imagem no meio do comentário | Agora sim | Feito | No fim da seção escolhida |
| Editor com prévia | Agora sim | Feito | A prévia usa as telas da sessão |
| Desfazer edição | Agora sim | Feito | |
| Lista das editadas | Agora sim | Feito | Em Administração, Questões |
| Histórico de versões | Agora sim | Feito | O Orto não tem |
| Exportar edições para o repositório | Agora sim | Feito | |
| Esconder ou apagar questão | Não | Depois | Hoje invalidaria cópias de segurança (seção 3) |
| Questão anulada | Não | Depois | Por ora, "Sem gabarito confirmado" tira a questão da nota |
| Relatar erro na questão, com triagem no painel | Não | Depois, primeiro da fila | Precisa de tabela, limite de envios e aviso de privacidade |
| Nota do aluno para o comentário | Não | Depois | Mostra qual comentário refazer primeiro |
| Porcentagem da turma por alternativa | Não | Depois | Só faz sentido com respostas suficientes no servidor |
| Copiar link e abrir uma questão avulsa | Não | Depois | Não precisa de banco |
| Suas tentativas anteriores no cartão | Não | Depois | O histórico já existe no navegador |
| Triagem de qualidade do acervo | Em parte | Depois | O painel mostra a cobertura da correção, não a qualidade |
| Autoavaliação da questão discursiva | Não | Depois | |
| Tentar lembrar antes de ver as opções | Não | Depois | |
| Gabarito pela bibliografia, ao lado do da banca | Em parte | Manter o alerta | O alerta do comentário já explica a divergência |
| Videoaula do tema | Não | Depois | Depende de haver vídeo |
| Ver no atlas a partir da questão | Não | Depois | O atlas existe em página própria |
| ChatGPT flutuante | Não | Decisão do Tales | Resposta sem revisão clínica |
| Limite diário de questões e assinatura | Não | Decisão do Tales | Parte 15 das ideias |
| Classificação ortopédica citada na questão | Não | Não se aplica | Conteúdo do Orto |
| Favoritar, marcar para rever, notas e grifo | Sim | Já existe | |
| Riscar alternativa e registrar a confiança | Sim | Já existe | |
| Embaralhar e atalhos de teclado | Sim | Já existe | |
| Resumo do tema e referências no comentário | Sim | Já existe | |
| Revisão, caderno de erros e simulados | Sim | Já existe | |

## 3. O que foi implementado

**Na sessão.** Depois da correção, o administrador vê "Adicionar imagem" e "Editar questão". Para os demais, nada
muda.

**Janela de imagem.** Colar, arrastar ou escolher. A imagem é reduzida para até 1600 px e convertida. A legenda precisa começar
por "Fonte:". Quem envia escolhe onde ela entra: no fim de uma seção do conceito, na explicação de uma alternativa ou
na própria questão. Também confirma que não há rosto nem dado de paciente.

**Editor.** Em `#/admin/questoes/<prova>:<número>`. Edita enunciado, alternativas, gabarito, classificação, alerta,
conceito, explicações, referências e figuras, com prévia ao lado. Alterar o texto do comentário retira a marca de conferido pela pediatra.

**Edição por cima do arquivo.** Só os campos que mudaram são guardados. O resto continua vindo do repositório, então
uma correção feita no arquivo ainda chega à questão editada. Sem Supabase, ou com ele fora do ar, valem só os arquivos.

**Duas pessoas ao mesmo tempo.** Quem salva por último recebe um aviso para reabrir a questão, em vez de apagar o
trabalho do outro.

**Histórico.** Cada gravação e cada desfazer ficam registrados com data e conta. "Trazer esta versão" preenche o
formulário, e a versão volta a valer depois de salvar.

**Endereço de imagem.** O texto aceita figura de `public/figuras/` ou do bucket `ped-questoes` do próprio projeto.
Qualquer outro endereço é ignorado.

### Levar as edições ao repositório

1. Em Administração, Questões, use "Exportar edições".
2. Baixe cada item de `imagens` e guarde no caminho indicado em `guardar`.
3. **Mescle** `provas`, `temas` e `comentarios` nos arquivos de origem, sem substituir o arquivo inteiro. A origem dos comentários tem
   campos internos, como `paginasLidas` e `pendencias`, que o site não conhece.
4. Rode o publicador e os testes. Depois de publicar, desfaça a edição na questão, para o arquivo voltar a mandar.

### Para ligar

A migração `supabase/migrations/20261222112000_edicoes_questoes.sql` **não foi aplicada em nenhum banco**. Ela cria as tabelas,
as funções e o bucket. Até ser aplicada, os atalhos não aparecem. Para testá-la em memória, com o pglite instalado,
use `node scripts/teste-edicoes.cjs`.

### O que ficou de fora

- **Mudar o número de alternativas, esconder ou apagar questão.** A restauração da cópia de segurança recusa o arquivo
  inteiro se uma questão ou letra respondida não existir mais. Isso precisa mudar antes.
- **Recalcular notas antigas.** Mudar o gabarito vale para as próximas respostas. O histórico do aluno fica como estava.
- **Apagar do bucket a imagem que saiu do texto.** Ela continua guardada, porque uma versão do histórico pode usá-la.
- **Imagem arrastada por link de outro site.** Só entra arquivo ou imagem copiada.
- **Figuras no pacote offline.** O pacote já não levava `public/figuras/`, e as do bucket seguem a mesma regra.
