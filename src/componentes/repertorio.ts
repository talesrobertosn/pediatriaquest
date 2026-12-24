export const repertorio = {
  leitura: ["leitura", "escuta", "descanso"],
  curiosidade: ["espiar", "escuta", "leitura"],
  descanso: ["descanso", "respiro", "leitura"],
  boasVindas: ["aceno", "escuta", "espiar"],
  alegria: ["festa", "risada", "aceno"],
  brincadeira: ["espiar", "risada", "aceno"]
} as const;

export type Cena = keyof typeof repertorio;

export function cenaDaPose(pose: string, quem: string): Cena {
  switch (pose) {
    case "trofeu": case "festa": return "alegria";
    case "aceno": return "boasVindas";
    case "soneca": return "descanso";
    case "esconde": return "curiosidade";
    case "estudando": case "pensando": return "leitura";
    default: return quem === "pepe" ? "brincadeira" : quem === "tata" ? "descanso" : "curiosidade";
  }
}

// Assim como a coruja do Orto, cada personagem evita repetir a última resposta.
export function sortear(opcoes: readonly string[], anterior: string, acaso = Math.random()) {
  const candidatas = opcoes.filter(opcao => opcao !== anterior);
  return candidatas[Math.floor(acaso * candidatas.length)];
}
