/** Native presentation blocks, no niche renderers and no execution authority. */
import type { BlockFamily, CapabilityId } from "../capabilities/registry";
import { CAPABILITY_REGISTRY } from "../capabilities/registry";
import type { IRScreen, UniversalIR } from "../ir/schema";
import { escapeText as e, type PublicContent } from "./content";

export interface BlockContext { ir: UniversalIR; screen: IRScreen; content: PublicContent; /** The screen hero already shows the description. */ hero?: boolean }
export interface NativeBlock { label: string; render: (context: BlockContext) => string }
const empty = (text: string) => `<p class="nu-empty">${e(text)}</p>`;
const action = (name: string, label: string, attrs = "") => `<button type="button" data-nx-action="${name}"${attrs} disabled>${e(label)}</button>`;
/** Literal number only: 10–11 digits (Brazil) or already prefixed with 55. */
export function whatsappNumber(raw: string | null | undefined): string | null {
  const number = raw?.replace(/\D/g, "");
  return number && /^(?:55)?\d{10,11}$/.test(number) ? `${number.length <= 11 ? "55" : ""}${number}` : null;
}
const money = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);
function records({ ir, screen }: BlockContext): string {
  const ent = ir.entities.find(x => x.slug === screen.entitySlug);
  if (!ent) return empty("Nenhum cadastro vinculado a esta tela.");
  const controls = ent.fields.map(f => {
    const id = `field_${screen.id}_${f.name}`;
    const attrs = `id="${e(id)}" name="${e(f.name)}"${f.required ? " required" : ""}`;
    // A link to another cadastro is chosen from that cadastro's records; the runtime fills the options.
    if (ent.relations.some(r => r.field === f.name)) return `<label for="${e(id)}">${e(f.label)}</label><select ${attrs}><option value="">Selecione</option></select>`;
    if (f.options?.length) return `<label for="${e(id)}">${e(f.label)}</label><select ${attrs}>${f.options.map(o => `<option>${e(o)}</option>`).join("")}</select>`;
    if (f.type === "longtext") return `<label for="${e(id)}">${e(f.label)}</label><textarea ${attrs}></textarea>`;
    const type = ({ email: "email", phone: "tel", number: "number", money: "number", date: "date", datetime: "datetime-local" } as Record<string, string>)[f.type] ?? "text";
    return `<label for="${e(id)}">${e(f.label)}</label><input type="${type}" ${attrs}${f.type === "money" ? ' step="0.01"' : ""}>`;
  }).join("");
  return `<div data-nx-mount="records" data-nx-view="${recordView(ent.view)}"><details class="nu-new"><summary class="nu-cta">Novo registro: ${e(ent.singular)}</summary><fieldset disabled><legend>${e(ent.singular)}</legend>${controls}${action("save_record", "Salvar registro")}</fieldset></details>${empty("Os registros privados não são incluídos nesta prévia.")}</div>`;
}
/** Views this compiler draws; the others are listed as cards and reported in the warnings. */
export function recordView(view: string): "table" | "cards" | "kanban" { return view === "table" || view === "kanban" ? view : "cards"; }
/** Field that names the workflow step: a status-like option field first, else the first option field that is not a link. */
export function groupField(ent: UniversalIR["entities"][number]): UniversalIR["entities"][number]["fields"][number] | null {
  const options = ent.fields.filter(f => (f.options?.length ?? 0) > 0 && !ent.relations.some(r => r.field === f.name));
  return options.find(f => f.type === "status" || /status|etapa|situa[cç][aã]o|fase|andamento/i.test(f.label)) ?? options[0] ?? null;
}
function catalog(ctx: BlockContext): string {
  const items = ctx.content.catalog;
  return (items.length ? `<div class="nu-cards">${items.map(i => `<article class="nu-card">${i.image ? `<img src="${e(i.image)}" alt="${e(i.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}<h3>${e(i.title)}</h3>${i.description ? `<p>${e(i.description)}</p>` : ""}${i.price !== undefined ? `<strong>${e(money(i.price))}</strong>` : ""}${action("add_cart", "Adicionar ao carrinho", ` data-nx-id="${i.id}"`)}</article>`).join("")}</div>` : empty("Nenhum produto fornecido.")) + `<aside class="nu-card"><h3>Carrinho</h3><div data-nx-mount="cart">${empty("Carrinho indisponível nesta prévia estrutural.")}${action("checkout", "Finalizar compra")}</div></aside>`;
}
function presentation({ ir, content, hero }: BlockContext): string {
  const contact = ir.capabilities.resolved.includes("presentation.contact");
  const number = whatsappNumber(ir.facts.whatsapp ?? content.contact?.whatsapp);
  const wa = number ? `https://wa.me/${number}?text=${encodeURIComponent(content.whatsappMessage ?? "")}` : null;
  return `${content.description && !hero ? `<p class="nu-lead">${e(content.description)}</p>` : ""}${content.sections.map(s => `<section id="section_${s.id}" class="nu-card"><h3>${e(s.title)}</h3>${s.image ? `<img src="${e(s.image)}" alt="${e(s.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}${s.paragraphs.map(p => `<p>${e(p)}</p>`).join("")}${s.faq.map(f => `<details><summary>${e(f.question)}</summary><p>${e(f.answer)}</p></details>`).join("")}</section>`).join("")}${content.images.length ? `<div class="nu-cards" aria-label="Galeria de imagens">${content.images.map((src, i) => `<img src="${e(src)}" alt="Imagem ${i + 1}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`).join("")}</div>` : ""}${contact && (content.contact?.address || ir.facts.address) ? `<address>${e(content.contact?.address ?? ir.facts.address ?? "")}</address>` : ""}${contact && wa ? `<a class="nu-cta" href="${e(wa)}" target="_blank" rel="noopener noreferrer">Conversar pelo WhatsApp</a>` : ""}${contact && content.contact?.phone ? `<p>Telefone: ${e(content.contact.phone)}</p>` : ""}${contact && content.contact?.email ? `<p>E-mail: <a href="mailto:${e(content.contact.email)}">${e(content.contact.email)}</a></p>` : ""}`;
}
export const NATIVE_BLOCKS: Readonly<Record<BlockFamily, NativeBlock>> = {
  presentation: { label: "Apresentação", render: presentation },
  commerce: { label: "Catálogo e carrinho", render: catalog },
  booking: { label: "Agendamento", render: ({ content }) => `${content.services.length ? `<ul>${content.services.map(s => `<li><strong>${e(s.title)}</strong>${s.price !== undefined ? ` · ${e(money(s.price))}` : ""}</li>`).join("")}</ul>` : empty("Nenhum serviço fornecido.")}<div data-nx-mount="booking"><fieldset disabled><legend>Escolher horário</legend><label>Data<input type="date" name="booking_date"></label>${action("book_slot", "Confirmar agendamento")}</fieldset>${empty("Disponibilidade e conflitos dependem do serviço de agenda, ainda não conectado.")}</div>` },
  records: { label: "Registros", render: records },
  routine: { label: "Rotina e acompanhamento", render: ({ content }) => content.tasks.length ? `<div data-nx-mount="routine"><fieldset disabled><legend>Atividades</legend>${content.tasks.map(t => `<label><input type="checkbox" data-task="${t.id}">${e(t.title)}</label>`).join("")}</fieldset>${empty("Progresso e histórico dependem da execução do Bloco 3.")}</div>` : empty("Nenhuma atividade fornecida.") },
  dashboard: { label: "Indicadores", render: () => `<div data-nx-mount="dashboard">${empty("Sem dados carregados: nenhum indicador ou gráfico é calculado nesta prévia.")}</div>` },
  finance: { label: "Movimentações financeiras", render: () => `${empty("Nenhuma movimentação carregada; saldos e cobranças não são simulados.")}${action("create_transaction", "Adicionar movimentação")}` },
  auth: { label: "Acesso e permissões", render: () => empty("Contas e permissões dependem de sessão verificada no servidor. A prévia não autentica usuários.") },
  media: { label: "Mídia", render: () => empty("A reprodução depende dos arquivos e do player, ainda não conectados ao compilador universal.") },
};
export interface CapabilityBinding { capability: CapabilityId; block: BlockFamily; requires: readonly CapabilityId[]; execution: "pending_runtime" | "pending_server" | "local_device" }
/** What the Block 3 browser runtime really executes on the device. Server-enforced capabilities never appear here. */
export const LOCAL_DEVICE_CAPABILITIES: readonly CapabilityId[] = ["presentation.pages", "presentation.faq", "presentation.contact", "commerce.catalog", "commerce.cart", "booking.services", "routine.checklist", "routine.progress", "dashboard.metrics", "data.persistence"];
export function capabilityBindings(ir: UniversalIR, localRuntime = false): CapabilityBinding[] {
  return ir.capabilities.resolved.map(capability => {
    const spec = CAPABILITY_REGISTRY[capability];
    return { capability, block: spec.block, requires: [...spec.requires], execution: spec.serverEnforced ? "pending_server" : localRuntime && LOCAL_DEVICE_CAPABILITIES.includes(capability) ? "local_device" : "pending_runtime" };
  });
}
