import "./forca.css";

export const forcas = ["combina muito", "combina", "vale lembrar"] as const;
export const nomeDaForca: Record<string, string> = {
  "combina muito": "Combina muito",
  combina: "Combina",
  "vale lembrar": "Vale lembrar",
};
/** Quanto a hipótese combina com o quadro: três barras e o nome por extenso, sem depender só da cor. */
export function Forca({ faixa }: { faixa: string }) {
  return (
    <span className="forca" data-forca={faixa}>
      <span aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {nomeDaForca[faixa]}
    </span>
  );
}
