import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test} from "vitest";
import {Online} from "./modulos/Agora";
test("a equipe e a própria conta aparecem online, sem esconder os estudantes",()=>{
  const html=renderToStaticMarkup(createElement(Online,{lista:[
    {id:"abc",nome:"Ana",eu:true,equipe:true},{id:"def",nome:"Luís",eu:false,equipe:false}
  ]}));
  for(const parte of ["Online agora · 2","Ana","Equipe","Você","Luís"]) expect(html).toContain(parte);
  expect(html.match(/Você/g)).toHaveLength(1);
  expect(html.match(/Equipe/g)).toHaveLength(1);
});
test("uma falha não vira zero pessoas",()=>{
  const html=renderToStaticMarkup(createElement(Online,{lista:null}));
  expect(html).not.toContain("· 0");
  expect(html).toContain("Sem conexão");
});
