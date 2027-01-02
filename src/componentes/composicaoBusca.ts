import type {KeyboardEvent} from "react";

// Durante a composição, as setas e Enter pertencem ao método de entrada.
// Em input de busca, Escape também apagaria o prefixo já confirmado no Chrome.
export function compondoBusca(e:KeyboardEvent<HTMLInputElement>){
  if(!e.nativeEvent.isComposing)return false;
  if(e.key==="Escape"){
    e.preventDefault();
    e.stopPropagation();
  }
  return true;
}
