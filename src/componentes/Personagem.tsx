import gigi from "../arte/turma/gigi-poses.webp";
import pepe from "../arte/turma/pepe-poses.webp";
import tata from "../arte/turma/tata-poses.webp";

// Cada folha tem 4 quadros lado a lado: parado, piscando, acenando, comemorando.
const folhas = { pepe, gigi, tata } as const;
const descricoes = {
  pepe: "Pepê, o bebê",
  gigi: "Gigi, a girafa",
  tata: "Tatá, o tatu-bola"
} as const;

export type Quem = keyof typeof folhas;
export type Humor = "vivo" | "acenando" | "comemorando";

/**
 * Personagem animado da Turma. "vivo" pisca e acena de vez em quando; os outros humores fixam a pose.
 * Decorativo por padrão (sem texto alternativo); passe `descrever` quando a imagem for o conteúdo.
 */
export const Personagem = ({ quem, humor = "vivo", tamanho = 160, descrever = false }: { quem: Quem; humor?: Humor; tamanho?: number; descrever?: boolean }) => (
  <span
    className={`personagem personagem-${quem} humor-${humor}`}
    style={{ width: tamanho, height: tamanho, backgroundImage: `url(${folhas[quem]})` }}
    role={descrever ? "img" : undefined}
    aria-label={descrever ? descricoes[quem] : undefined}
    aria-hidden={descrever ? undefined : true}
  />
);
