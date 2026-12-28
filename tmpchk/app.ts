import { runApplicationPipeline } from "../src/lib/application-engine.server";
const spec:any = { projectId:'test-valid', projectIntent:'application', appName:'FinanceApp', billing:"active", pricing:"standard",
 entities:[{name:'invoices',fields:[{name:'amount',type:'number'}]}],
 blueprint:{pages:[{slug:'dashboard',type:'dashboard',title:'Painel',sections:[{kind:'table',entity:'invoices'}]}]} };
const o:any = await runApplicationPipeline("Aplicativo de Finanças", spec);
console.log(o.status, JSON.stringify(o.stages ?? o, null, 1).slice(0,2500));
