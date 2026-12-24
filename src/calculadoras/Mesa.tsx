import {Esqueleto} from "../componentes/EsperaTurma";
import { useState, useEffect } from "react";
import { BarraPaciente } from "./Base";
import { idade, ler, vazio } from "./modelo";
import { Doses } from "./Doses";
import { Eletrolitos } from "./Eletrolitos";
import type { Mesa as Dados } from "../../nucleo/eletrolitos";
import type { Remedio } from "../../nucleo/dosesPediatricas";
import "./mesa.css";

export default function Mesa({ id }: { id: "doses" | "eletrolitos" }) {
  const [dados, receber] = useState<Dados | Remedio[]>(),
    [erro, falhar] = useState(false),
    [ciclo, reiniciar] = useState(0);
  const [medida, mudar] = useState(vazio),
    [dias, definir] = useState(""),
    [versao, limpar] = useState(0);
  const doses = id === "doses";
  useEffect(() => {
    const c = new AbortController();
    falhar(false);
    fetch("/calculadoras/" + id + ".json", { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => {
        if (!(doses ? v?.length : v?.fichas?.length)) throw Error();
        receber(v);
      })
      .catch(() => {
        if (!c.signal.aborted) falhar(true);
      });
    return () => c.abort();
  }, [id, doses, ciclo]);
  const meses = dias
    ? Number.isInteger(ler(dias)) && ler(dias) <= 365
      ? ler(dias) / 30.4375
      : NaN
    : idade(medida);
  const peso = ler(medida.peso);
  return (
    <div className="pagina ms">
      <div className="calc-voltar">
        <a href="#/calculadoras">← Calculadoras</a>
        <a href={"#/calculadoras/" + (doses ? "eletrolitos" : "doses")}>
          {doses ? "Mesa de eletrólitos" : "Doses pediátricas"} →
        </a>
      </div>
      <h1>{doses ? "Doses pediátricas" : "Mesa de eletrólitos"}</h1>
      <p>Ferramenta de estudo. Não substitui a avaliação médica nem a prescrição. Analise caso a caso.</p>
      <div className="ci">
        <BarraPaciente
          clinica
          medida={medida}
          sexo=""
          dias={dias}
          alterarDias={(v) => {
            definir(v);
            mudar({ ...medida, anos: "", meses: "" });
          }}
          alterar={(d) => {
            if (d.medida) {
              if (d.medida.anos || d.medida.meses) definir("");
              mudar(d.medida);
            }
          }}
          limpar={() => {
            mudar(vazio);
            definir("");
            limpar(versao + 1);
          }}
        />
        {erro ? (
          <button onClick={() => reiniciar(ciclo + 1)}>Conteúdo indisponível. Tentar novamente</button>
        ) : !dados ? (
          <Esqueleto forma="lista">Abrindo a calculadora…</Esqueleto>
        ) : Array.isArray(dados) ? (
          <Doses key={versao} {...{ meses, peso }} lista={dados} />
        ) : (
          <Eletrolitos key={versao} {...{ meses, peso }} mesa={dados} />
        )}
      </div>
    </div>
  );
}
