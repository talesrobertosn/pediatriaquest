/**
 * Preparo das imagens enviadas pelo administrador, no desenho do Orto (src/admin/imagensQuestao.ts de lá): aceita colar,
 * arrastar e escolher, e sempre redesenha a imagem antes de enviar. Redesenhar reduz o peso e descarta os metadados da
 * foto (local, data, aparelho).
 */
const LARGURA_MAXIMA=1600, LIMITE=5*1024*1024;

/** Medidas finais: no máximo 1600 px no maior lado, sem nunca ampliar. */
export function medidas(largura:number,altura:number):[number,number]{
  const escala=Math.min(1,LARGURA_MAXIMA/Math.max(largura,altura));
  return [Math.max(1,Math.round(largura*escala)),Math.max(1,Math.round(altura*escala))];
}
export const nomeSeguro=(nome:string)=>nome.replace(/\.[^.]*$/,"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
  .replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50).replace(/-$/,"")||"imagem";

export async function prepararImagem(arquivo:File){
  const endereco=URL.createObjectURL(arquivo);
  try{
    const img=new Image();
    img.src=endereco;
    await img.decode().catch(()=>{throw Error("Não consegui abrir esta imagem. Tente salvar como JPG ou PNG.")});
    const tamanho=medidas(img.naturalWidth,img.naturalHeight);
    const tela=document.createElement("canvas");
    [tela.width,tela.height]=tamanho;
    const pincel=tela.getContext("2d");
    if(!pincel) throw Error("Este navegador não conseguiu preparar a imagem.");
    pincel.fillStyle="#fff";
    pincel.fillRect(0,0,...tamanho);
    pincel.drawImage(img,0,0,...tamanho);
    const gerar=(tipo:string)=>new Promise<Blob|null>(ok=>tela.toBlob(ok,tipo,.86));
    // O Safari antigo não grava WebP e devolve PNG: nesse caso vai em JPEG.
    let blob=await gerar("image/webp");
    if(blob?.type!=="image/webp") blob=await gerar("image/jpeg");
    if(!blob) throw Error("Este navegador não conseguiu converter a imagem.");
    if(blob.size>LIMITE) throw Error("A imagem passa de 5 MB mesmo depois de reduzida.");
    return {blob,extensao:blob.type==="image/webp"?"webp":"jpg",tamanho,nome:nomeSeguro(arquivo.name)};
  }finally{URL.revokeObjectURL(endereco)}
}

/** A primeira imagem de um colar ou de um arrastar. */
export function imagemDaTransferencia(dados:DataTransfer|null):File|undefined{
  return [...(dados?.files??[])].find(f=>f.type.startsWith("image/"));
}
