import {rotaDoEndereco} from "../../rota";
const CHAVE_RECENTES = "ped:portal:recentes";

/** As últimas páginas abertas nesta visita (só os endereços; some ao fechar a aba). */
export function lerRecentes(): string[] {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(CHAVE_RECENTES) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch { return []; }
}
export function registrarVisita() {
  const id = rotaDoEndereco().replace(/^#\/?/, "").replace(/\?.*$/, "");
  if (!id || id.startsWith("sessao") || id === "menu") return;
  try { sessionStorage.setItem(CHAVE_RECENTES, JSON.stringify([id, ...lerRecentes().filter((r) => r !== id)].slice(0, 4))); }
  catch { /* O menu também funciona sem armazenamento. */ }
}

