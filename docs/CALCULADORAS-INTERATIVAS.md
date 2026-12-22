# Calculadoras interativas

Abra `#/calculadoras/curvas` ou `#/calculadoras/pressao`. Os três componentes são exportados por `src/calculadoras/Base.tsx`. Importe também `interativas.css` e use o contêiner `.ci`.

- Passe à `BarraPaciente` o `sexo`, a `medida`, a função `alterar` para mudanças parciais e `limpar` para apagar toda a sessão. Reutilize a sessão em memória de `Interativas.tsx`. Os campos de data são descartados ao calcular ou cancelar. A conversão em meses usa dias divididos por 30,4375. Nunca envie medidas à URL, ao armazenamento do navegador ou ao servidor.
- Em `CampoNumero`, passe `nome`, `valor` como texto e `mudar`. Use `ler` de `modelo.ts` ao calcular. O `passo` controla os botões. A `faixa` apenas avisa. Passe também `deslizar` para mostrar o controle sincronizado.
- Passe à `Regua` as quatro `faixas` em ordem e o `indice` da classificação, começando em zero. A posição é categórica. Escreva os limites ao lado, com unidades.

Os indicadores por idade usam os motores do núcleo. Perímetro cefálico e peso por comprimento ou estatura usam as tabelas OMS e a classificação do pedi-growth, com os rótulos traduzidos. O histórico separa os gráficos de comprimento e estatura. O gráfico de pressão mantém o percentil de estatura da criança e calcula cada idade por `referenciaPorPercentil`. A média aritmética usa todos os pares preenchidos e válidos, sem arredondar antes do cálculo. Um par incompleto suspende o resultado.

Mantenha a faixa de revisão e o bloqueio do visitante. Para conferir, rode `npm test` e, com o servidor local sem contas em execução, `node scripts/testar-curvas.mjs`.

## Navegação e instrumentos

No painel, Alt e o número da etapa levam ao bloco correspondente. Em tela pequena, use Etapas, Resultado ou um deslize horizontal fora dos campos e do gráfico. A alça fecha a folha por toque ou ao arrastar para baixo.

Em Curvas, as setas percorrem a referência. Shift e seta vertical ou o arraste vertical do ponto alteram apenas a medida em edição. Para IMC, isso preenche o campo manual. O histórico só muda ao salvar. Com duas medidas salvas, Reproduzir percorre a série em ordem de idade. A figura ao lado da régua é ilustrativa e não converte outros indicadores em estatura.

O ponteiro indica a categoria da pressão. Os percentis vêm das linhas do resultado. A seringa representa o texto em mL que o motor já calculou. Para uma faixa, os dois extremos usam a mesma escala gráfica. O fim da escala não indica qual seringa usar. A interface não libera ferramentas em conferência.
