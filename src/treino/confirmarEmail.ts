/** Mesmos atalhos fixos de Orto Questões, src/conta/confirmacaoPendente.ts. */
export function caixaDeEntrada(email: string): { nome: string; url: string } | null {
  const dominio = email.split('@')[1]?.trim().toLowerCase() ?? ''
  if (/^(gmail|googlemail)\.com$/.test(dominio)) return { nome: 'Gmail', url: 'https://mail.google.com/mail/u/0/#inbox' }
  if (/^(hotmail|outlook|live|msn)\.(com|com\.br)$/.test(dominio)) return { nome: 'Outlook', url: 'https://outlook.live.com/mail/0/' }
  if (/^(yahoo|ymail)\.(com|com\.br)$/.test(dominio)) return { nome: 'Yahoo Mail', url: 'https://mail.yahoo.com/' }
  if (/^(icloud|me|mac)\.com$/.test(dominio)) return { nome: 'iCloud Mail', url: 'https://www.icloud.com/mail' }
  if (/^(uol|bol)\.com\.br$/.test(dominio)) return { nome: dominio.startsWith('uol') ? 'UOL Mail' : 'BOL Mail', url: dominio.startsWith('uol') ? 'https://email.uol.com.br/' : 'https://email.bol.uol.com.br/' }
  return null
}
/** Somente cadastros sem sessão precisam aguardar o link. */
export const aguardaConfirmacao=(criar:boolean,google:boolean,dados:object)=>
  criar&&!google&&!("session" in dados&&dados.session);

export const retornoDoEmail=()=>location.origin+location.pathname+"?ped_login=1";
