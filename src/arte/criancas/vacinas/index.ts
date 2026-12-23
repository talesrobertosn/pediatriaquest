import recemNascido from "./0.webp";
import doisMeses from "./2.webp";
import seisMeses from "./6.webp";
import umAno from "./12.webp";
import doisAnos from "./24.webp";
import quatroAnos from "./48.webp";
import noveAnos from "./108.webp";
import adolescente from "./144.webp";

// Marcos apenas da ilustração. Coordenadas dos olhos na tela transparente de 360 x 660.
export const fases = [
  { meses: 0, imagem: recemNascido, olhos: [[137,606],[146,587]], largura: 15, angulo: -64 },
  { meses: 2, imagem: doisMeses, olhos: [[150,544],[172,539]], largura: 15, angulo: -12 },
  { meses: 6, imagem: seisMeses, olhos: [[164,528],[192,528]], largura: 16, angulo: 0 },
  { meses: 12, imagem: umAno, olhos: [[166,498],[194,498]], largura: 16, angulo: 0 },
  { meses: 24, imagem: doisAnos, olhos: [[168,383],[196,383]], largura: 16, angulo: 0 },
  { meses: 48, imagem: quatroAnos, olhos: [[168,303],[195,302]], largura: 17, angulo: 0 },
  { meses: 108, imagem: noveAnos, olhos: [[174,219],[203,218]], largura: 17, angulo: 0 },
  { meses: 144, imagem: adolescente, olhos: [[165,84],[199,84]], largura: 19, angulo: 0 },
] as const;

export type IdadeIlustrada = typeof fases[number]["meses"];

export function faseDaCrianca(idadeMeses: number): IdadeIlustrada {
  return fases.filter(f => f.meses <= idadeMeses).at(-1)?.meses ?? 0;
}
