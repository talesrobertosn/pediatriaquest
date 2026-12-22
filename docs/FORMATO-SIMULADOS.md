# Ped Simulados

Guarde um caderno por subtema em `../conteudo-ped/claude/simulados/ped-simulado-<slug>.json`. O nome do arquivo deve corresponder ao id. Use o tema e o subtema de `public/provas/temas.json`.

## Modelo vazio para preencher

```json
{
  "id": "ped-simulado-",
  "nome": "Ped Simulados · ",
  "tema": "",
  "subtema": "",
  "questoes": [{
    "numero": 1,
    "enunciado": "",
    "alternativas": ["", "", "", ""],
    "gabarito": "A",
    "baseadaEm": [],
    "comentario": {
      "conceito": "\n### Por que esta questão foi criada\n",
      "correta": "",
      "incorretas": {"B":"","C":"","D":""},
      "referencias": [{"livro":"","edicao":"","capitulo":"","pagina":""}],
      "geradoEm": "",
      "conferido": false
    },
    "pendencias": []
  }]
}
```

A origem fica em `baseadaEm`, com uma ou mais chaves oficiais existentes como `tep-2018:3`. A justificativa fica dentro de `comentario.conceito`, logo abaixo do título indicado. Explique como o assunto caiu, em que ano e qual variação a questão explora. O comentário segue o formato do TEP. Preencha ao menos uma referência com livro, capítulo e página verificáveis. A data segue AAAA-MM-DD.

Use quatro alternativas diferentes, uma letra de A a D no gabarito e somente as outras letras em incorretas. Sete palavras consecutivas copiadas do enunciado ou de uma alternativa oficial impedem a publicação. Pendências ficam na origem.

## Conferência

Na raiz, execute `node scripts/simulados/conferir.mjs [arquivo ou pasta]`. Sem argumento, vale PED_SIMULADOS ou a pasta acima. O comando valida sem publicar. Para comparar com o site, use `node scripts/simulados/publicar.mjs --conferir`. Cada questão recebe a chave `<id do caderno>:<numero>`.
