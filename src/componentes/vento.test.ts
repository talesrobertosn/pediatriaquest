import {expect,test} from "vitest";
import {recortes,encaixe} from "./vento";

test("as pipas usam a pintura correta no celular e no computador",()=>{
  for(const tema of ["dia","noite"]){
    const vertical=recortes("/arte/podio-alto-"+tema+".webp");
    expect(vertical[0][1]).toBe(88.5);
    expect(recortes("/assets/podio-alto-"+tema+"-ABcf_102.webp")).toEqual(vertical);
    expect(recortes("/assets/podio-"+tema+"-12345-78.webp")[0][1]).toBe(70.3);
    expect(recortes("calculadoras-"+tema+"-680-xJF_rf01.webp")[1][0]).toBe("pendulo");
  }
  for(const nome of ["varanda-dia","varanda-noite","tep","concurso"]){
    expect(recortes("/assets/"+nome+"-cel-AB-f_102.webp")).toEqual(recortes(nome+".webp"));
    expect(recortes(nome+"-cel.webp")).toEqual(recortes(nome+".webp"));
  }
  expect(recortes("foto-clinica.webp")).toEqual([]);
});

test("os recortes acompanham o enquadramento, inclusive no corte vertical",()=>{
  expect(encaixe(360,360,900,1100,"50% 50%",true)).toEqual({width:360,height:440,left:0,top:-40});
  expect(encaixe(600,200,1000,500,"50% 100%",true)).toEqual({width:600,height:300,left:0,top:-100});
});
