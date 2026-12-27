#!/usr/bin/env node
import { randomUUID } from "node:crypto";

const required = ["BASE_URL","PROJECT_A_ID","PROJECT_B_ID","ENTITY_SLUG","RECORD_PAYLOAD_JSON","EMAIL_A","EMAIL_B","TEST_PASSWORD"];
const missing = required.filter((k) => !process.env[k]?.trim());
if (missing.length) {
  console.error("Variáveis obrigatórias ausentes: " + missing.join(", "));
  process.exit(2);
}
const env = process.env;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slug = /^[a-z0-9_]{1,40}$/;
let base, payload;
try { base = new URL(env.BASE_URL); if (!["http:","https:"].includes(base.protocol)) throw Error(); }
catch { console.error("BASE_URL precisa ser uma URL HTTP(S) válida."); process.exit(2); }
for (const k of ["PROJECT_A_ID","PROJECT_B_ID"]) {
  if (!uuid.test(env[k])) { console.error(k + " precisa ser UUID válido."); process.exit(2); }
}
if (env.PROJECT_A_ID === env.PROJECT_B_ID) { console.error("PROJECT_A_ID e PROJECT_B_ID devem ser distintos."); process.exit(2); }
if (!slug.test(env.ENTITY_SLUG)) { console.error("ENTITY_SLUG inválido: use letras minúsculas, números e _ (1–40)."); process.exit(2); }
try { payload = JSON.parse(env.RECORD_PAYLOAD_JSON); if (!payload || Array.isArray(payload) || typeof payload !== "object") throw Error(); }
catch { console.error("RECORD_PAYLOAD_JSON precisa ser um objeto JSON de campos do registro."); process.exit(2); }
if (!env.EMAIL_A.trim() || !env.EMAIL_B.trim() || env.EMAIL_A.trim().toLowerCase() === env.EMAIL_B.trim().toLowerCase()) {
  console.error("EMAIL_A e EMAIL_B precisam ser e-mails distintos."); process.exit(2);
}
if (env.TEST_PASSWORD.length < 6 || env.TEST_PASSWORD.length > 128) {
  console.error("TEST_PASSWORD deve ter entre 6 e 128 caracteres."); process.exit(2);
}
const A = env.PROJECT_A_ID, B = env.PROJECT_B_ID, E = env.ENTITY_SLUG;
const U = env.UNAUTHORIZED_ENTITY?.trim() || ("nao_autorizado_" + randomUUID().replaceAll("-","").slice(0,12));
if (!slug.test(U)) { console.error("UNAUTHORIZED_ENTITY inválida."); process.exit(2); }
const auth = "/api/public/app-auth", records = "/api/public/app-records";
const out = [], generated = [], sessions = { a: null, b: null };
const cleanExpected = Object.fromEntries(Object.entries(payload)
  .filter(([k]) => !["id","user_id","created_at"].includes(k))
  .map(([k,v]) => [k, typeof v === "string" && !v.trim() ? null : v]));
const stamp = () => new Date().toISOString();
async function post(path, body, token) {
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = "Bearer " + token;
  try {
    const r = await fetch(new URL(path, base), { method:"POST", headers, body:JSON.stringify(body), cache:"no-store" });
    let data = null; try { data = await r.json(); } catch {}
    return { status:r.status, data };
  } catch { return { status:0, data:null }; }
}
function add(id,path,status,expected,obtained,pass) {
  out.push({ id, time:stamp(), endpoint:path, method:path === "—" ? "—" : "POST",
    http:status === null ? "—" : String(status), expected, obtained,
    result:pass === null ? "PENDENTE" : pass ? "APROVADO" : "REPROVADO" });
}
const hasSession = (r) => r.status === 200 && typeof r.data?.s === "string" && r.data.s.length > 10;
const rows = (r) => Array.isArray(r?.data?.rows?.[E]) ? r.data.rows[E] : [];
const hasId = (r,id) => rows(r).some((x) => x?.id === id);
const same = (r,id) => {
  const row = rows(r).find((x) => x?.id === id);
  return !!row && Object.entries(cleanExpected).every(([k,v]) => row[k] === v);
};
const brief = (r) => r.status === 0 ? "falha de rede" : r.status + (r.data?.error ? "; mensagem omitida" : "");

console.log("DB-01 | Projeto A: " + A + " | Projeto B: " + B + " | Entidade: " + E);
console.log("Entidade não autorizada: " + U);
console.log("Pré-condição do operador: projetos exclusivos e schema aplicado em A.");
console.log("ALERTA: nenhuma limpeza automática de registros ou tabelas será executada.");
add("DB-01","—",null,"variáveis válidas; projetos distintos; schema A aplicado","validação local concluída; estado real do banco não consultado",null);

// DB-02 — signup A.
const sa = await post(auth,{a:"signup",p:A,n:"Conta teste A",e:env.EMAIL_A,pw:env.TEST_PASSWORD});
const saok = hasSession(sa) && sa.data.r === "client";
if (saok) sessions.a = sa.data.s;
add("DB-02",auth,sa.status,"200; papel inicial client",saok ? "200; client; sessão recebida" : brief(sa),saok);

// DB-03 — login A.
const la = await post(auth,{a:"login",p:A,e:env.EMAIL_A,pw:env.TEST_PASSWORD});
const laok = hasSession(la); if (laok) sessions.a = la.data.s;
add("DB-03",auth,la.status,"200; nova sessão A",laok ? "200; sessão recebida" : brief(la),laok);

// DB-04 — put A e list independente.
const idA = randomUUID(); generated.push({id:idA,createdBy:"A",step:"DB-04"});
const putA = sessions.a ? await post(records,{a:"put",p:A,e:E,id:idA,row:payload},sessions.a) : {status:null};
const putAok = putA.status === 200;
add("DB-04-put",records,putA.status,"200; registro A criado",putAok ? "200; gravação confirmada" : putA.status === null ? "sessão A indisponível" : brief(putA),putAok);
const listA = sessions.a ? await post(records,{a:"list",p:A,e:[E]},sessions.a) : {status:null};
const listAok = listA.status === 200 && hasId(listA,idA) && same(listA,idA);
add("DB-04-list",records,listA.status,"200; registro A presente e campos conferem",listAok ? "200; registro A confirmado" : listA.status === null ? "sessão A indisponível" : brief(listA),listAok);

// DB-05 — login novo e leitura persistida.
const la2 = await post(auth,{a:"login",p:A,e:env.EMAIL_A,pw:env.TEST_PASSWORD});
const la2ok = hasSession(la2); if (la2ok) sessions.a = la2.data.s;
add("DB-05-login",auth,la2.status,"200; nova sessão A",la2ok ? "200; sessão recebida" : brief(la2),la2ok);
const listA2 = sessions.a ? await post(records,{a:"list",p:A,e:[E]},sessions.a) : {status:null};
const db05ok = la2ok && listA2.status === 200 && hasId(listA2,idA) && same(listA2,idA);
add("DB-05-list",records,listA2.status,"200; mesmo registro após novo login",db05ok ? "200; persistência confirmada" : listA2.status === null ? "sessão A indisponível" : brief(listA2),db05ok);

// DB-06 — B no mesmo projeto, isolamento e releitura por A.
const sb = await post(auth,{a:"signup",p:A,n:"Conta teste B",e:env.EMAIL_B,pw:env.TEST_PASSWORD});
const sbok = hasSession(sb) && sb.data.r === "client"; if (sbok) sessions.b = sb.data.s;
add("DB-06-signup",auth,sb.status,"200; papel inicial client",sbok ? "200; client" : brief(sb),sbok);
const lb = await post(auth,{a:"login",p:A,e:env.EMAIL_B,pw:env.TEST_PASSWORD});
const lbok = hasSession(lb); if (lbok) sessions.b = lb.data.s;
add("DB-06-login",auth,lb.status,"200; sessão B",lbok ? "200; sessão recebida" : brief(lb),lbok);
const idB = randomUUID(); generated.push({id:idB,createdBy:"B",step:"DB-06"});
const putB = sessions.b ? await post(records,{a:"put",p:A,e:E,id:idB,row:payload},sessions.b) : {status:null};
const putBok = putB.status === 200;
add("DB-06-put-own",records,putB.status,"200; registro próprio B",putBok ? "200; registro B gravado" : putB.status === null ? "sessão B indisponível" : brief(putB),putBok);
const listB = sessions.b ? await post(records,{a:"list",p:A,e:[E]},sessions.b) : {status:null};
const listBok = listB.status === 200 && !hasId(listB,idA) && hasId(listB,idB);
add("DB-06-list",records,listB.status,"200; B vê B e não vê o ID de A",listBok ? "200; isolamento de leitura confirmado" : listB.status === null ? "sessão B indisponível" : brief(listB),listBok);
const putForeign = sessions.b ? await post(records,{a:"put",p:A,e:E,id:idA,row:payload},sessions.b) : {status:null};
const putForeignOk = putForeign.status === 400 || putForeign.status === 409;
add("DB-06-put-foreign",records,putForeign.status,"400/409; B não altera registro A",putForeignOk ? brief(putForeign) + "; tentativa rejeitada" : putForeign.status === null ? "sessão B indisponível" : brief(putForeign),putForeignOk);
const delForeign = sessions.b ? await post(records,{a:"del",p:A,e:E,id:idA},sessions.b) : {status:null};
add("DB-06-del-foreign",records,delForeign.status,"qualquer status; integridade comprovada pela releitura de A",
  delForeign.status === null ? "sessão B indisponível" : brief(delForeign) + "; 200 pode ser idempotente",null);
const verifyA = sessions.a ? await post(records,{a:"list",p:A,e:[E]},sessions.a) : {status:null};
const integrity = verifyA.status === 200 && hasId(verifyA,idA) && same(verifyA,idA);
const delRow = out.find((x) => x.id === "DB-06-del-foreign");
if (delRow) {
  const delVerified = delForeign.status !== null && integrity;
  delRow.result = delVerified ? "APROVADO" : "REPROVADO";
  delRow.obtained += delVerified ? "; releitura de A confirmou integridade" : "; releitura de A não confirmou integridade";
}
add("DB-06-integrity",records,verifyA.status,"200; registro A intacto após operações de B",
  integrity ? "200; registro A intacto" : verifyA.status === null ? "sessão A indisponível" : "registro A ausente/alterado",integrity);

// DB-07 — token A com p do projeto B.
const cross = sessions.a ? await post(records,{a:"list",p:B,e:[E]},sessions.a) : {status:null};
add("DB-07",records,cross.status,"401; token A não opera no projeto B",
  cross.status === 401 ? "401; incompatibilidade rejeitada" : cross.status === null ? "sessão A indisponível" : brief(cross),cross.status === 401);

// DB-08 — inspect client, owner opcional, tabela não autorizada.
const inspectClient = sessions.a ? await post(records,{a:"inspect",p:A,e:[E]},sessions.a) : {status:null};
add("DB-08-inspect-client",records,inspectClient.status,"403; client não inspeciona clientes",
  inspectClient.status === 403 ? "403; negado" : inspectClient.status === null ? "sessão A indisponível" : brief(inspectClient),inspectClient.status === 403);
if (env.OWNER_TOKEN?.trim()) {
  const owner = await post(records,{a:"inspect",p:A,e:[E]},env.OWNER_TOKEN.trim());
  const ok = owner.status === 200 || owner.status === 403;
  add("DB-08-inspect-owner",records,owner.status,"200 com consentimento explícito; 403 sem consentimento",
    ok ? brief(owner) + "; conferir source_prompt salvo" : brief(owner),ok);
} else add("DB-08-inspect-owner",records,null,"opcional: 200 com consentimento; 403 sem consentimento","PENDENTE; OWNER_TOKEN não informado",null);
const unauthorized = sessions.a ? await post(records,{a:"list",p:A,e:[U]},sessions.a) : {status:null};
add("DB-08-unauthorized-table",records,unauthorized.status,"404; slug ausente de created_tables",
  unauthorized.status === 404 ? "404; tabela rejeitada" : unauthorized.status === null ? "sessão A indisponível" : brief(unauthorized),unauthorized.status === 404);

console.log("\nID | Horário | Endpoint | Método | Status HTTP | Esperado | Obtido | Status");
for (const r of out) console.log([r.id,r.time,r.endpoint,r.method,r.http,r.expected,r.obtained,r.result].join(" | "));
console.log("\nUUIDs de registros gerados (não implica que a gravação foi aceita):");
for (const x of generated) console.log(x.step + " | conta " + x.createdBy + " | " + x.id);
console.log("UUIDs internos de app_end_users não são retornados pela API pública e não podem ser listados por este script.");
console.log("Projetos: A=" + A + " | B=" + B);
console.log("Nenhuma limpeza automática foi executada. Nunca compartilhe tokens, senhas ou Authorization.");
console.log("DB-06 só aprova integridade quando a releitura autenticada de A confirma o mesmo registro.");
if (out.some((r) => r.result !== "APROVADO")) process.exitCode = 1;
