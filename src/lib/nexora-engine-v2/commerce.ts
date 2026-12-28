/**
 * NEXORA ENGINE V2 — regras de e-commerce embutidas em toda loja gerada:
 * frete por UF (espelho exato de `public.nx_app_shipping_quote`), cupom do dono, CPF e código de cupom.
 * JS puro (ES5) injetado no runtime da loja; o banco recalcula tudo no pedido — o navegador só exibe.
 */
export const FREE_SHIPPING_FROM = 199;

export const COMMERCE_JS = `var NX_REG={SE:["SP","RJ","MG","ES"],S:["PR","SC","RS"],CO:["DF","GO","MT","MS"],NE:["BA","SE","AL","PE","PB","RN","CE","PI","MA"],N:["AM","PA","AC","RO","RR","AP","TO"]};
var NX_TAB={SE:[14.9,24.9,"3 a 6","1 a 2"],S:[17.9,29.9,"4 a 7","2 a 3"],CO:[21.9,36.9,"5 a 8","2 a 4"],NE:[24.9,42.9,"6 a 10","3 a 5"],N:[29.9,52.9,"8 a 14","4 a 7"]};
function nxRegion(uf){uf=String(uf||"").toUpperCase();for(var k in NX_REG)if(NX_REG[k].indexOf(uf)>-1)return k;return null}
function nxQuote(uf,sub){var r=nxRegion(uf);if(!r)return[];var t=NX_TAB[r],free=sub>=${FREE_SHIPPING_FROM};return[{id:"pac",label:"Econômica (PAC)",days:t[2]+" dias úteis",cost:free?0:t[0]},{id:"express",label:"Expressa (Sedex)",days:t[3]+" dias úteis",cost:t[1]}]}
function nxDisc(sub,c){if(!c||!(sub>0))return 0;var v=+c.value||0;var d=c.kind==="percent"?Math.round(sub*Math.min(v,100))/100:Math.min(v,sub);return Math.max(0,Math.round(d*100)/100)}
function nxCpfOk(s){s=String(s||"").replace(/\\D/g,"");if(s.length!==11||/^(\\d)\\1+$/.test(s))return false;for(var t=9;t<11;t++){var n=0;for(var i=0;i<t;i++)n+=+s[i]*(t+1-i);if(((10*n)%11)%10!==+s[t])return false}return true}
function nxGenCode(){var a="ABCDEFGHJKLMNPQRSTUVWXYZ",s="";for(var i=0;i<4;i++)s+=a[Math.floor(Math.random()*a.length)];return s+(Math.floor(Math.random()*90)+10)}
`;
