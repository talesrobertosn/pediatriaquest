import { useEffect, useState } from "react";
import { useTurma } from "./Turma";
import lista from "../arte/turma/movimentos/animacoes.json";
import gigiParada from "../arte/turma/gigi.webp";
import pepeParado from "../arte/turma/pepe.webp";
import tataParado from "../arte/turma/tata.webp";

// Os movimentos são animações prontas (WebP animado), 6 por personagem, feitas a partir de 12 poses desenhadas.
const arquivos = import.meta.glob("../arte/turma/movimentos/*/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const parados = { pepe: pepeParado, gigi: gigiParada, tata: tataParado } as const;
const descricoes = { pepe: "Pepê, o bebê", gigi: "Gigi, a girafa", tata: "Tatá, o tatu-bola" } as const;

export type Quem = keyof typeof parados;
export type Movimento = { id: string; nome: string; ms: number; url: string };

export const movimentosDe = (quem: Quem): Movimento[] =>
  (lista as Record<string, { id: string; nome: string; arquivo: string; ms: number }[]>)[quem].map((m) => ({
    id: m.id,
    nome: m.nome,
    ms: m.ms,
    url: arquivos[`../arte/turma/movimentos/${m.arquivo}`]
  }));

const querMenosMovimento = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Personagem animado da Turma.
 * - `movimento`: repete um movimento só (por exemplo "festa").
 * - `roteiro`: alterna entre os movimentos listados, um depois do outro.
 * Sem nenhum dos dois, alterna entre todos. Quem pede menos movimento no aparelho vê o retrato parado.
 */
export const Personagem = ({ quem, movimento, roteiro, tamanho = 160, descrever = false, quieto = false }: { quem: Quem; movimento?: string; roteiro?: string[]; tamanho?: number; descrever?: boolean; quieto?: boolean }) => {
  const todos = movimentosDe(quem);
  const ids = movimento ? [movimento] : roteiro ?? todos.map((m) => m.id);
  const fila = ids.map((id) => todos.find((m) => m.id === id)).filter((m): m is Movimento => Boolean(m));
  const [passo, setPasso] = useState(0);
  const atual = fila[passo % fila.length];
  const parado = useTurma().pausa || quieto || querMenosMovimento() || !atual;

  useEffect(() => {
    if (parado || fila.length < 2) return;
    const espera = setTimeout(() => setPasso((p) => p + 1), atual.ms * 2);
    return () => clearTimeout(espera);
  }, [passo, parado, fila.length, atual?.ms]);

  return (
    <img
      className="personagem"
      src={parado ? parados[quem] : atual.url}
      width={tamanho}
      height={tamanho}
      alt={descrever ? descricoes[quem] : ""}
      aria-hidden={descrever ? undefined : true}
      draggable={false}
    />
  );
};
