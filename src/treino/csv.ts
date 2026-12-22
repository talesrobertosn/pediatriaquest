export const campo=(v:string|number)=>typeof v==="number"?String(v):'"'+(/^[\t\r\n]|^\s*[=+@-]/.test(v)?"'"+v:v).replace(/"/g,'""')+'"';

export function baixarCsv(nome:string,conteudo:string){
  const url=URL.createObjectURL(new Blob(["\ufeff"+conteudo],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");
  a.href=url;
  a.download=nome;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
