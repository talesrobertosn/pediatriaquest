// Ponto de entrada da página local de teste. Expõe as ferramentas para o navegador.
import { ferramentas } from "../nucleo/registro.js";

(globalThis as unknown as { PED: unknown }).PED = { ferramentas };
