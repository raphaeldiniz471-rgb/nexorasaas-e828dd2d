import { resolve } from "@/lib/education/intent/resolver";
for (const m of ["Estou com muita dificuldade em português.", "continuar"]) { const r = resolve(m, { pendingSlot: "goal", hasJourney: true }); console.log(m, r.decision, JSON.stringify(r.intents), JSON.stringify(r.entities)); }
