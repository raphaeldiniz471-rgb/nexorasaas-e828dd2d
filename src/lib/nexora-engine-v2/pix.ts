// Pix estático (BR Code oficial do Banco Central) gerado no navegador da loja.
// Puro: recebe chave, nome, cidade e valor; devolve o "copia e cola" com CRC16.
export const PIX_JS = `function NXPIX(k,nm,ct,v){var f=function(i,s){s=String(s);return i+(s.length<10?"0":"")+s.length+s},n=function(s,m){return String(s||"").normalize("NFD").replace(/[^A-Za-z0-9 ]/g,"").toUpperCase().trim().slice(0,m)||"LOJA"},p=f("00","01")+f("26",f("00","br.gov.bcb.pix")+f("01",k))+f("52","0000")+f("53","986")+f("54",Number(v).toFixed(2))+f("58","BR")+f("59",n(nm,25))+f("60",n(ct,15))+f("62",f("05","***"))+"6304",c=65535;for(var i=0;i<p.length;i++){c^=p.charCodeAt(i)<<8;for(var j=0;j<8;j++)c=c&32768?((c<<1)^4129):(c<<1);c&=65535}return p+("000"+c.toString(16).toUpperCase()).slice(-4)}`;

/** Extrai a chave Pix escrita no pedido ("chave pix: ..."). */
export function pixKeyFromPrompt(p: string): string {
  const m = (p || "").match(/chave\s*pix\s*(?:é|e|:|=|-)?\s*([^\s,;]+)/i);
  return m ? m[1].replace(/[.)]+$/, "") : "";
}

export function pixCode(key: string, name: string, city: string, value: number): string {
  // eslint-disable-next-line no-new-func
  return new Function(`${PIX_JS};return NXPIX`)()(key, name, city, value);
}
