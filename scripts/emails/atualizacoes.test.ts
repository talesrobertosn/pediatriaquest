import {readFileSync,readdirSync} from "node:fs";
import {expect,test} from "vitest";

const pasta="supabase/migrations/";
/** Já aplicada e corrigida em 20261224030000. */
const corrigida="20261224020000_cartas_ped.sql";
test("nenhuma migração tem update ou delete sem where: o Supabase recusa nas chamadas pela API",()=>{
  const soltos:string[]=[];
  for(const f of readdirSync(pasta).filter(f=>f.endsWith(".sql")&&f!==corrigida)){
    const sql=readFileSync(pasta+f,"utf8").replace(/--[^\n]*/g,"");
    for(const [t] of sql.matchAll(/\b(?:update\s+[\w.]+(?:\s+\w+)?\s+set|delete\s+from)\b[^;]*;/gi)) if(!/\bwhere\b/i.test(t)) soltos.push(f+": "+t.slice(0,90));
  }
  expect(soltos).toEqual([]);
});
