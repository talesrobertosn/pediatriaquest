// As páginas geradas compartilham a escolha explícita do aplicativo.
export const temaSalvo=`<script>
function aplicarTemaPed(){
  var noite=false;
  try{noite=localStorage.getItem("ped-tema")==="escuro"}catch{}
  document.documentElement.dataset.tema=noite?"escuro":"claro";
  document.querySelectorAll("picture source[data-noite]").forEach(function(capa){
    capa.media=noite?"all":"not all";
  });
}
aplicarTemaPed();
document.addEventListener("DOMContentLoaded",aplicarTemaPed);
window.addEventListener("pageshow",aplicarTemaPed);
window.addEventListener("storage",function(e){if(!e.key||e.key==="ped-tema")aplicarTemaPed()});
</script>`;
