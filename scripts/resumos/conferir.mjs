import {provas,conferirArquivos} from "../conferir-arquivos.mjs";
import {conferirSecoes} from "./validacao.mjs";
const questoes=new Set(provas().flatMap(p=>p.questoes.map(q=>p.id+":"+q.numero)));
conferirArquivos(process.argv[2]??process.env.PED_RESUMOS??"../conteudo-ped/claude/resumos",
  (id,origem)=>conferirSecoes(origem,questoes));
