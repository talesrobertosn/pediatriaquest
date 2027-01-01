import {afterEach,expect,test,vi} from "vitest";
import {gravarCopia,ReversaoIncompleta} from "./gravarCopia";

afterEach(()=>vi.unstubAllGlobals());

function simular(falhar:(chave:string,valor:string)=>void){
  const estado=new Map([["x","1"],["y","2"]]);
  const setItem=vi.fn((chave:string,valor:string)=>{
    falhar(chave,valor);
    estado.set(chave,valor);
  });
  vi.stubGlobal("localStorage",{
    getItem:(chave:string)=>estado.get(chave)??null,setItem,
    removeItem:(chave:string)=>estado.delete(chave)
  });
  return {estado,setItem};
}
const dados=new Map([["x",3],["z",4],["y",5]]);

test.each(["x","z","y"])("a gravação recusada em %s permite repetir a cópia",alvo=>{
  let recusar=true;
  const {estado,setItem}=simular(chave=>{if(recusar&&chave===alvo)throw Error()});
  const original=new Map(estado);
  expect(gravarCopia(dados)).toBe(false);
  expect(estado).toEqual(original);
  recusar=false;
  expect(gravarCopia(dados)).toBe(true);
  expect(estado).toEqual(new Map([["x","3"],["z","4"],["y","5"]]));
  setItem.mockClear();
  expect(gravarCopia(dados)).toBe(true);
  expect(setItem).not.toHaveBeenCalled();
});

test("a reversão preserva edição paralela e informa quando não conseguiu desfazer tudo",()=>{
  const {estado}=simular(chave=>{
    if(chave==="y"){
      estado.set("x","6");
      throw Error();
    }
  });
  expect(()=>gravarCopia(dados)).toThrow(ReversaoIncompleta);
  expect(estado).toEqual(new Map([["x","6"],["y","2"]]));
});

test("uma recusa durante a reversão não interrompe as demais devoluções",()=>{
  const {estado}=simular((chave,valor)=>{if(chave==="y"||valor==="1")throw Error()});
  expect(()=>gravarCopia(dados)).toThrow(ReversaoIncompleta);
  expect(estado.has("z")).toBe(false);
  expect(estado.get("y")).toBe("2");
});
