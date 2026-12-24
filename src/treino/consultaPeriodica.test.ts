import {expect,it,vi} from "vitest";
import {consultaPeriodica} from "./consultaPeriodica";
it("reaproveita chamadas por conta e período, respeita o prazo e libera erros",async()=>{
  vi.useFakeTimers();
  try{
    const c=consultaPeriodica<number>(600000,n=>n>0);
    const buscar=vi.fn(async()=>1);
    await Promise.all([c.ler("a",buscar),c.ler("a",buscar)]);
    vi.advanceTimersByTime(599999);
    await c.ler("a",buscar);
    expect(buscar).toHaveBeenCalledTimes(1);
    await c.ler("b",buscar);
    vi.advanceTimersByTime(1);
    await c.ler("a",buscar);
    expect(buscar).toHaveBeenCalledTimes(3);
    c.limpar();
    await c.ler("b",async()=>0);
    await c.ler("b",buscar);
    expect(buscar).toHaveBeenCalledTimes(4);
  }finally{vi.useRealTimers()}
});
