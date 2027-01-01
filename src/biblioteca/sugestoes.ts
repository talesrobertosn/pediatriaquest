/** Sem item ativo, a seta para cima começa pelo fim da lista. */
export function moverSugestao(atual:number,total:number,passo:1|-1){
  if(!total)return -1;
  if(atual<0||atual>=total)return passo===1?0:total-1;
  return (atual+passo+total)%total;
}
