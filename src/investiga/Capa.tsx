import dia from "../arte/investiga/capa-dia.webp";
import noite from "../arte/investiga/capa-noite.webp";
import { useTurma } from "../componentes/Turma";
export function CapaInvestiga() {
  return (
    <img
      decoding="async"
      loading="lazy"
      alt=""
      src={useTurma().escuro ? noite : dia}
      width={48}
      height={44}
      style={{ objectFit: "cover", borderRadius: 12 }}
    />
  );
}
