# Phoenix e Phoenix-8

Versão TypeScript para uma avaliação por chamada, com os oito sistemas, os dois totais e a estimativa da pressão arterial média. Fonte local em [phoenix.py](../../terceiros/phoenix/phoenix.py), do projeto CU-DBMI-Peds/phoenix, arquivo `python/phoenix/phoenix.py`, commit `4f091024dd1b44a0008381cc8599028dafa51ea0`.

[Licença MIT](../../terceiros/phoenix/LICENSE). Copyright (c) 2024 Peter E. DeWitt, Seth Russell, Marget N. Rebull, L. Nelson Sanchez-Pinto, Tellen D. Bennett. A licença registra “Marget” e o README de terceiros registra “Margaret”.

## Pontos para revisão

- O Python inclui 216 meses para pressão e creatinina (linhas 95 e 202). A rubrica exclui esse valor. Seguimos o Python.
- Medidas omitidas, nulas ou NaN não somam pontos. Sem idade, a pressão não pontua, mas o componente renal assume zero mês e pode pontuar com creatinina a partir de 0,8 mg/dL (linhas 84 e 195 a 197).
- As contagens absolutas de neutrófilos e linfócitos seguem o Python em milhares de células/mm³. A rubrica usa células/mm³. Quem fornece SpO₂/FiO₂ deve verificar SpO₂ ≤ 97% conforme a nota b da rubrica, pois o cálculo recebe apenas a relação.
- O Python calcula os indicadores só pelos pontos. Aqui, sepse exige também `infeccaoSuspeita: true`. Com a suspeita ausente ou falsa, sepse e choque retornam falso. Apenas o total dos quatro sistemas originais entra nessa classificação.
