// Pix estático (BR Code oficial do Banco Central) gerado no navegador da loja.
// Puro: recebe chave, nome, cidade e valor; devolve o "copia e cola" com CRC16.
// QR Code desenhado no próprio navegador (sem serviço externo). Biblioteca MIT inline.
import QR_LIB from "../../../node_modules/qrcode-generator/dist/qrcode.js?raw";
export const QR_JS = String(QR_LIB).replace(/\(function \(factory\)[\s\S]*$/, "") + `;function NXQR(t){try{var q=qrcode(0,"M");q.addData(t);q.make();return q.createSvgTag({cellSize:4,margin:4,scalable:true,alt:"QR Code Pix"})}catch(_){return ""}}`;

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

/** Mensagem enviada no chat quando o app aceita Pix mas ainda não tem chave. */
export const PIX_ASK = "Para o pagamento por Pix funcionar, você precisa me passar a sua chave Pix. Com ela eu configuro o sistema para gerar o QR Code e o código copia e cola com o valor certo de cada pedido. Pode ser CPF, CNPJ, e-mail, celular ou chave aleatória.";

/** Lê uma chave Pix válida numa resposta livre ("minha chave é 123.456.789-09"). Devolve "" se não houver. */
export function parsePixKey(text: string): string {
  const t = String(text ?? "");
  const email = t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
  if (email) return email[0].toLowerCase();
  const uuid = t.match(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i);
  if (uuid) return uuid[0].toLowerCase();
  const phone = t.match(/\+55[\s\d()-]{10,16}/);
  if (phone) { const d = phone[0].replace(/\D/g, ""); if (d.length === 12 || d.length === 13) return "+" + d; }
  for (const m of t.matchAll(/\d[\d.\/\s()-]{9,20}\d/g)) {
    const d = m[0].replace(/\D/g, "");
    if (d.length === 14 && validCnpj(d)) return d;
    if (d.length === 11 && validCpf(d)) return d;
    if (d.length === 11 && d[2] === "9") return "+55" + d; // celular com DDD
  }
  return "";
}

function validCpf(d: string): boolean {
  if (/^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +d[9] && dv(10) === +d[10];
}
function validCnpj(d: string): boolean {
  if (/^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => { const w = n === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2]; const s = w.reduce((a, x, i) => a + x * +d[i], 0); const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === +d[12] && dv(13) === +d[13];
}
