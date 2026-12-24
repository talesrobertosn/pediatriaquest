import {test,expect} from "vitest";
import {tempoRestante} from "./RelogioCota";
test("a cota usa o vencimento absoluto do servidor, inclusive ao voltar à aba",()=>{
 const fim="2027-01-01T03:00:00Z",t=Date.parse(fim);
 expect(tempoRestante(fim,t-86400000)).toBe("24:00:00");
 expect(tempoRestante(fim,t-3723000)).toBe("01:02:03");
 expect(tempoRestante(fim,t-1)).toBe("00:00:01");
 expect(tempoRestante(fim,t+1000)).toBe("00:00:00");
 expect(tempoRestante("?",t)).toBeNull();
});
