import { runEducationTurn } from "@/lib/education/intent/engine.server";
const userId = "676be207-a3ee-4205-8ba5-f1f93474b40c";
const msgs = process.argv.slice(2);
const history: any[] = [];
for (const m of msgs) {
  const r = await runEducationTurn({ userId, message: m, history });
  console.log("\n>>> " + m + "\n" + (r ? `[${r.intent}] ${r.reply.slice(0, 500)}` : "(null → motor padrão)"));
  history.push({ role: "user", content: m }, { role: "assistant", content: r?.reply ?? "" });
}
process.exit(0);
