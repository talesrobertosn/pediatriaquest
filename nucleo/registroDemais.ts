// Escores, contas e tabelas curtas. A ordem da lista única fica em registro.ts.
import { contas } from "./contas.js";
import { escores } from "./escores.js";
import { phoenixFerramenta } from "./phoenixFerramenta.js";
import { alvarado, capurroSomatico, pram } from "./escoresArtigos.js";
import { asmaNih, asmaWood, pas } from "./escoresLivros.js";
import { anestesicoLocal, sedacaoAnalgesia } from "./sedacao.js";
import { sequenciaRapida } from "./sequencia.js";
import { tuboTraqueal } from "./tubo.js";
import type { Ferramenta } from "./tipos.js";

export const iniciais: Ferramenta[] = [...escores, ...contas];
export const seguintes: Ferramenta[] = [
  phoenixFerramenta, tuboTraqueal, sequenciaRapida, sedacaoAnalgesia, anestesicoLocal, pas, asmaNih, asmaWood,
  capurroSomatico, alvarado, pram
];
