import {provas,conferirArquivos} from "../conferir-arquivos.mjs";
import {indexarOficiais,publicarCaderno} from "./publicacao.mjs";
const oficiais=indexarOficiais(provas());
conferirArquivos(process.argv[2]??process.env.PED_SIMULADOS??"../conteudo-ped/claude/simulados",
  (id,dados)=>publicarCaderno(id,dados,oficiais).erros);
