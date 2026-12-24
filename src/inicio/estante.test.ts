import {expect,it} from "vitest";
import {escolher} from "./Estante";
import type {ResumoBiblioteca} from "./dados";

const r=(id:string,area:string):ResumoBiblioteca=>({id,area,titulo:id,minutos:5});
const lista=[r("sepse","Emergência"),r("anafilaxia","Emergências"),r("asma","Respiratório"),r("oma","Respiratório"),r("itu","Nefro")];
it("abre com o que está sendo lido e varia as áreas",()=>{
  expect(escolher(lista,"oma",new Set(),3).map(x=>x.id)).toEqual(["oma","sepse","itu"]);
  expect(escolher(lista,undefined,new Set(["sepse"]),3).map(x=>x.id)).toEqual(["anafilaxia","asma","itu"]);
});
it("completa a fileira quando as áreas acabam, sem repetir",()=>{
  const ids=escolher(lista,"asma",new Set(["asma"]),5).map(x=>x.id);
  expect(new Set(ids).size).toBe(5);
});
