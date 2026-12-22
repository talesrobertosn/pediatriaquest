# Revisão institucional do Ped Questões

Termos de uso, Privacidade e Direitos autorais e fontes são rascunhos para o Tales revisar antes da publicação.

## Identificação do responsável

- Nome da empresa ou razão social | a preencher pelo Tales
- CNPJ | a preencher pelo Tales
- Endereço | a preencher pelo Tales
- Responsável pelo atendimento de privacidade | a preencher pelo Tales

## Antes de liberar

1. Criar e testar contato@pedquestoes.com.br. A caixa ainda não existe. Até lá, manter o aviso em Contato. O formulário só abre o programa de e-mail. Confirmar como verificar a identidade de quem pede exclusão e como responder aos pedidos.
2. Revisar as finalidades, bases legais, operadores, transferências, prazos de retenção de registros técnicos, e-mails e cópias de segurança e as exceções de conservação. Conferir a [LGPD, em especial os artigos 9, 15, 16 e 18](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm). Definir data de vigência dos textos.
3. Verificar permissões das provas, imagens e citações, autoria, edição e fonte. Conferir os créditos com AVISOS-DE-TERCEIROS.md e a [Lei de Direitos Autorais, artigo 46](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm).
4. Revisar a migração 20261222230000_excluir_minha_conta.sql, ainda não aplicada. Em ambiente isolado, testar dois titulares, sessão antiga, confirmação incorreta, visitante e eventual conta com arquivos no Storage. O [Supabase documenta restrições à exclusão de proprietários de arquivos e a validade dos tokens já emitidos](https://supabase.com/docs/guides/auth/managing-user-data#deleting-users). Conferir também as [permissões das funções](https://supabase.com/docs/guides/database/functions). A função exige sessão atual, usa auth.uid() como titular e não remove arquivos editoriais compartilhados.
5. Validar os textos finais, substituir o aviso de endereço em preparação após ativar a caixa e remover a marca de rascunho somente depois da aprovação.
