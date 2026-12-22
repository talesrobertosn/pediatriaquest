export function lerRetorno(url:URL){
  if(url.searchParams.get("ped_login")!=="1")return null;
  const parametros=url.searchParams;
  const fragmento=new URLSearchParams(url.hash.slice(1));
  const erro=parametros.get("error")??fragmento.get("error");
  if((parametros.get("error_code")??fragmento.get("error_code"))==="otp_expired")return {rota:"#/conta/link-invalido"};
  if(erro==="access_denied")return {rota:"#/conta/cancelado"};
  const codigo=parametros.get("code");
  if(erro||!codigo?.trim()||parametros.getAll("code").length!==1)return {rota:"#/conta/link-invalido"};
  return {rota:"#/conta/confirmando",codigo};
}

export function mensagemRetorno(rota:string){
  switch(rota){
    case "#/conta/cancelado":return "O acesso foi cancelado ou recusado. Tente entrar de novo.";
    case "#/conta/link-invalido":return "Não foi possível confirmar o acesso. Se o link expirou ou já foi usado, peça outro e abra no mesmo navegador em que fez o pedido.";
    case "#/conta/sem-conexao":return "Não foi possível conectar. Confira a internet e tente entrar novamente.";
    case "#/conta/sessao-encerrada":return "Sua sessão terminou. Entre novamente para sincronizar as respostas pendentes deste aparelho.";
  }
}
