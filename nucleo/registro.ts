// Lista única das ferramentas do Ped Questões.

import { contas } from "./contas.js";
import { crescimento } from "./crescimento.js";
import { escores } from "./escores.js";
import { phoenixFerramenta } from "./phoenixFerramenta.js";
import { pressao } from "./pressao.js";
import { alvarado, capurroSomatico, pram } from "./escoresArtigos.js";
import { asmaNih, asmaWood, pas } from "./escoresLivros.js";
import { anestesicoLocal, sedacaoAnalgesia } from "./sedacao.js";
import { sequenciaRapida } from "./sequencia.js";
import { tuboTraqueal } from "./tubo.js";
import type { Ferramenta } from "./tipos.js";

const todas: Ferramenta[] = [
  ...escores, ...contas, ...crescimento, pressao, phoenixFerramenta,
  tuboTraqueal, sequenciaRapida, sedacaoAnalgesia, anestesicoLocal, pas, asmaNih, asmaWood, capurroSomatico, alvarado, pram
];

// Fora do site até a pediatra conferir (22/12/2026). As três de dose não tiveram segunda leitura independente
// concluída, e a tabela do PRAM não pôde ser conferida na fonte. Para liberar, tirar o id daqui.
export const EM_CONFERENCIA = ["sequencia-rapida", "sedacao-analgesia", "anestesico-local", "pram"];

export const ferramentas = todas.filter((f) => !EM_CONFERENCIA.includes(f.id));

export const ferramentaPorId = (id: string): Ferramenta | undefined => ferramentas.find((f) => f.id === id);

// Só para os testes: inclui as que estão fora do site.
export const ferramentasComConferencia = todas;

export type { Ferramenta, Entrada, Resultado, Valores } from "./tipos.js";
