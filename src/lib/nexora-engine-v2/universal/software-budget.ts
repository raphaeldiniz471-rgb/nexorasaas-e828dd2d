import { parse, type Node } from "acorn";

/** Cooperative accidental-loop protection, NOT a hostile-code sandbox or heap limit. */
export const BUDGET_NAME = "__nxBudget";
type Ast = Node & Record<string, unknown>;
const asNode = (v: unknown): Ast | null => v && typeof v === "object" && "type" in v && "start" in v && "end" in v ? v as Ast : null;

/** Instrument parsed JavaScript, never string/regex replacement of source syntax. */
export function instrumentSoftware(js: string): string {
  if (js.length > 200_000) throw new Error("Módulo muito grande para executar.");
  const tree = parse(js, { ecmaVersion: "latest", sourceType: "script", allowReturnOutsideFunction: true });
  const edits: { at: number; text: string }[] = [];
  let count = 0;
  const insert = (at: number, text: string) => edits.push({ at, text });
  const check = BUDGET_NAME + "();";
  const visit = (node: Ast) => {
    if (++count > 60_000) throw new Error("Módulo complexo demais para executar.");
    if (node.type === "Identifier" && node["name"] === BUDGET_NAME) throw new Error("Identificador reservado para a execução.");
    if (node.type === "ImportExpression" || (node.type === "CallExpression" && asNode(node["callee"])?.["name"] === "eval")) throw new Error("Código dinâmico não permitido.");
    if (["WhileStatement", "DoWhileStatement", "ForStatement", "ForInStatement", "ForOfStatement"].includes(node.type)) {
      const body = asNode(node["body"]);
      if (body?.type === "BlockStatement") insert(body.start + 1, check);
      else if (body) { insert(body.start, "{" + check); insert(body.end, "}"); }
    }
    if (["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"].includes(node.type)) {
      const body = asNode(node["body"]);
      if (body?.type === "BlockStatement") {
        // Preserve directive prologues, e.g. 'use strict'.
        const statements = Array.isArray(body["body"]) ? body["body"].map(asNode).filter((n): n is Ast => !!n) : [];
        const first = statements.find(s => !s["directive"]);
        insert(first?.start ?? body.end - 1, check);
      } else if (body) { insert(body.start, "(" + BUDGET_NAME + "(),"); insert(body.end, ")"); }
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) { for (const item of value) { const child = asNode(item); if (child) visit(child); } }
      else { const child = asNode(value); if (child) visit(child); }
    }
  };
  const root = asNode(tree);
  if (!root) throw new Error("Módulo sem árvore válida.");
  visit(root);
  for (const e of edits.sort((a, b) => b.at - a.at)) js = js.slice(0, e.at) + e.text + js.slice(e.at);
  return js;
}

/** A new allowance after returning to the event loop, not after swallowing the exception. */
export function createSoftwareBudget(maxSteps = 20_000, maxMs = 250) {
  let steps = 0, start = 0, stopped = false;
  const clock = () => performance.now();
  return () => {
    if (steps === 0) { start = clock(); setTimeout(() => { steps = 0; }, 0); }
    if (stopped || ++steps > maxSteps || clock() - start > maxMs) {
      stopped = true;
      throw new Error("NX_EXECUTION_BUDGET: execução interrompida por excesso de trabalho.");
    }
  };
}