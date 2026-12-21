-- A cota de explicações acompanha a de questões. Limites maiores já configurados são preservados.
update conteudo.limites as comentario
set conta_hora = greatest(comentario.conta_hora, questao.conta_hora),
    conta_dia = greatest(comentario.conta_dia, questao.conta_dia),
    anonimo_dia = greatest(comentario.anonimo_dia, questao.anonimo_dia),
    atualizado_em = now()
from conteudo.limites as questao
where comentario.tipo = 'comentario'
  and questao.tipo = 'questao'
  and (comentario.conta_hora < questao.conta_hora
       or comentario.conta_dia < questao.conta_dia
       or comentario.anonimo_dia < questao.anonimo_dia);
