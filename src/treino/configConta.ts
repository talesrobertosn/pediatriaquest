export function configurarConta(url = "", chave = "") {
  if (!url && !chave) return null;
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(url) ||
      !/^sb_publishable_[\w-]{20,}$/.test(chave)) {
    throw Error("Confira a URL e a chave publicável do Supabase do Ped Questões.");
  }
  return {url: url.replace(/\/$/, ""), chave};
}
