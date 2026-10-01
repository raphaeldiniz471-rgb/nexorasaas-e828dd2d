/**
 * Nexora — Tradutor nativo de UI (sem IA externa, sem rede).
 *
 * Fonte 1: dicionários de locale do próprio app (`src/locales/*`).
 * Fonte 2: glossário curado de termos de interface da Nexora.
 *
 * Nunca lança e nunca depende de provider. Strings desconhecidas voltam
 * intactas — o app segue funcional em qualquer idioma suportado.
 */
import ptBR from "@/locales/pt-BR/common.json";
import enUS from "@/locales/en-US/common.json";
import esES from "@/locales/es-ES/common.json";

export type TargetLang = "en" | "en-US" | "es" | "es-ES" | "fr" | "de" | "it" | "pt-BR" | "pt-PT";

function flatten(obj: unknown, prefix = "", out: Record<string, string> = {}) {
  if (!obj || typeof obj !== "object") return out;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[key] = v;
    else flatten(v, key, out);
  }
  return out;
}

/** Glossário curado pt-BR → [en-US, es-ES]. */
const GLOSSARY: Record<string, [string, string]> = {
  "Painel": ["Dashboard", "Panel"],
  "Painel de Controle": ["Control Panel", "Panel de control"],
  "Configurações": ["Settings", "Ajustes"],
  "Configurações do projeto": ["Project settings", "Ajustes del proyecto"],
  "Idioma": ["Language", "Idioma"],
  "Tema": ["Theme", "Tema"],
  "Cor": ["Color", "Color"],
  "Entrar": ["Sign in", "Entrar"],
  "Sair": ["Sign out", "Salir"],
  "Criar conta": ["Create account", "Crear cuenta"],
  "Esqueci minha senha": ["Forgot my password", "Olvidé mi contraseña"],
  "Senha": ["Password", "Contraseña"],
  "E-mail": ["Email", "Correo electrónico"],
  "Nome": ["Name", "Nombre"],
  "Telefone": ["Phone", "Teléfono"],
  "Salvar": ["Save", "Guardar"],
  "Salvar alterações": ["Save changes", "Guardar cambios"],
  "Cancelar": ["Cancel", "Cancelar"],
  "Excluir": ["Delete", "Eliminar"],
  "Remover": ["Remove", "Quitar"],
  "Editar": ["Edit", "Editar"],
  "Novo": ["New", "Nuevo"],
  "Novo projeto": ["New project", "Nuevo proyecto"],
  "Adicionar": ["Add", "Añadir"],
  "Buscar": ["Search", "Buscar"],
  "Pesquisar": ["Search", "Buscar"],
  "Filtrar": ["Filter", "Filtrar"],
  "Voltar": ["Back", "Volver"],
  "Continuar": ["Continue", "Continuar"],
  "Avançar": ["Next", "Siguiente"],
  "Concluir": ["Finish", "Finalizar"],
  "Enviar": ["Send", "Enviar"],
  "Publicar": ["Publish", "Publicar"],
  "Republicar": ["Republish", "Republicar"],
  "Publicado": ["Published", "Publicado"],
  "Rascunho": ["Draft", "Borrador"],
  "Visualizar": ["Preview", "Vista previa"],
  "Visualização": ["Preview", "Vista previa"],
  "Código": ["Code", "Código"],
  "Versões": ["Versions", "Versiones"],
  "Versão": ["Version", "Versión"],
  "Histórico": ["History", "Historial"],
  "Domínios": ["Domains", "Dominios"],
  "Domínio": ["Domain", "Dominio"],
  "Segurança": ["Security", "Seguridad"],
  "Desempenho": ["Performance", "Rendimiento"],
  "Qualidade": ["Quality", "Calidad"],
  "Testes": ["Tests", "Pruebas"],
  "Implantação": ["Deployment", "Despliegue"],
  "Banco de dados": ["Database", "Base de datos"],
  "Integrações": ["Integrations", "Integraciones"],
  "Equipe": ["Team", "Equipo"],
  "Usuários": ["Users", "Usuarios"],
  "Usuário": ["User", "Usuario"],
  "Clientes": ["Clients", "Clientes"],
  "Cliente": ["Client", "Cliente"],
  "Projetos": ["Projects", "Proyectos"],
  "Projeto": ["Project", "Proyecto"],
  "Meus sites": ["My sites", "Mis sitios"],
  "Meus projetos": ["My projects", "Mis proyectos"],
  "Criador de Projetos": ["Project Builder", "Creador de Proyectos"],
  "Criador de Criativos": ["Creative Studio", "Creador de Creativos"],
  "Agenda": ["Schedule", "Agenda"],
  "Agendamentos": ["Appointments", "Citas"],
  "Finanças": ["Finance", "Finanzas"],
  "Financeiro": ["Finance", "Finanzas"],
  "Pagamentos": ["Payments", "Pagos"],
  "Pagamento": ["Payment", "Pago"],
  "Receita": ["Revenue", "Ingresos"],
  "Despesas": ["Expenses", "Gastos"],
  "Saldo": ["Balance", "Saldo"],
  "Relatórios": ["Reports", "Informes"],
  "Relatório": ["Report", "Informe"],
  "Assinatura": ["Subscription", "Suscripción"],
  "Planos": ["Plans", "Planes"],
  "Plano": ["Plan", "Plan"],
  "Preços": ["Pricing", "Precios"],
  "Grátis": ["Free", "Gratis"],
  "Mensal": ["Monthly", "Mensual"],
  "Anual": ["Yearly", "Anual"],
  "Começar agora": ["Get started", "Empezar ahora"],
  "Fale conosco": ["Contact us", "Contáctanos"],
  "Contato": ["Contact", "Contacto"],
  "Sobre": ["About", "Acerca de"],
  "Sobre nós": ["About us", "Sobre nosotros"],
  "Serviços": ["Services", "Servicios"],
  "Depoimentos": ["Testimonials", "Testimonios"],
  "Perguntas frequentes": ["FAQ", "Preguntas frecuentes"],
  "Benefícios": ["Benefits", "Beneficios"],
  "Recursos": ["Features", "Funciones"],
  "Galeria": ["Gallery", "Galería"],
  "Horários": ["Hours", "Horarios"],
  "Endereço": ["Address", "Dirección"],
  "Início": ["Home", "Inicio"],
  "Ajuda": ["Help", "Ayuda"],
  "Suporte": ["Support", "Soporte"],
  "Notificações": ["Notifications", "Notificaciones"],
  "Perfil": ["Profile", "Perfil"],
  "Conta": ["Account", "Cuenta"],
  "Sim": ["Yes", "Sí"],
  "Não": ["No", "No"],
  "Carregando...": ["Loading...", "Cargando..."],
  "Carregando": ["Loading", "Cargando"],
  "Enviando...": ["Sending...", "Enviando..."],
  "Salvando...": ["Saving...", "Guardando..."],
  "Erro": ["Error", "Error"],
  "Sucesso": ["Success", "Éxito"],
  "Atenção": ["Warning", "Atención"],
  "Pendente": ["Pending", "Pendiente"],
  "Ativo": ["Active", "Activo"],
  "Inativo": ["Inactive", "Inactivo"],
  "Concluído": ["Completed", "Completado"],
  "Cancelado": ["Canceled", "Cancelado"],
  "Hoje": ["Today", "Hoy"],
  "Ontem": ["Yesterday", "Ayer"],
  "Amanhã": ["Tomorrow", "Mañana"],
  "Semana": ["Week", "Semana"],
  "Mês": ["Month", "Mes"],
  "Ano": ["Year", "Año"],
  "Data": ["Date", "Fecha"],
  "Hora": ["Time", "Hora"],
  "Status": ["Status", "Estado"],
  "Descrição": ["Description", "Descripción"],
  "Título": ["Title", "Title"],
  "Detalhes": ["Details", "Detalles"],
  "Total": ["Total", "Total"],
  "Nenhum resultado": ["No results", "Sin resultados"],
  "Nenhum item encontrado": ["No items found", "No se encontraron elementos"],
  "Selecione": ["Select", "Seleccionar"],
  "Opcional": ["Optional", "Opcional"],
  "Obrigatório": ["Required", "Obligatorio"],
  "Baixar": ["Download", "Descargar"],
  "Enviar arquivo": ["Upload file", "Subir archivo"],
  "Copiar": ["Copy", "Copiar"],
  "Copiado": ["Copied", "Copiado"],
  "Compartilhar": ["Share", "Compartir"],
  "Renomear projeto": ["Rename project", "Renombrar proyecto"],
  "Treinar o IA Builder": ["Train the AI Builder", "Entrenar el AI Builder"],
};

let localeIndex: Record<string, Record<string, string>> | null = null;

function buildLocaleIndex() {
  if (localeIndex) return localeIndex;
  const pt = flatten(ptBR);
  const en = flatten(enUS);
  const es = flatten(esES);
  const idx: Record<string, Record<string, string>> = { "en-US": {}, "es-ES": {} };
  for (const [key, ptValue] of Object.entries(pt)) {
    if (en[key]) idx["en-US"][ptValue] = en[key];
    if (es[key]) idx["es-ES"][ptValue] = es[key];
  }
  for (const [ptValue, [en2, es2]] of Object.entries(GLOSSARY)) {
    idx["en-US"][ptValue] ??= en2;
    idx["es-ES"][ptValue] ??= es2;
  }
  localeIndex = idx;
  return idx;
}

function matchCase(source: string, translated: string): string {
  if (source === source.toUpperCase() && source !== source.toLowerCase()) return translated.toUpperCase();
  if (source[0] && source[0] === source[0].toLowerCase()) return translated.charAt(0).toLowerCase() + translated.slice(1);
  return translated;
}

/**
 * Traduz um lote de strings de UI nativamente. Retorna apenas as que têm
 * tradução conhecida — o restante permanece no idioma original.
 */
export function nativeTranslateBatch(texts: string[], target: TargetLang): Record<string, string> {
  const out: Record<string, string> = {};
  if (target === "pt-BR" || target === "pt-PT") return out;
  const legacy = target === "en" ? "en-US" : target === "es" ? "es-ES" : target;
  const idx = buildLocaleIndex()[legacy];
  if (!idx) return out;
  for (const raw of texts) {
    const text = raw.trim();
    if (!text) continue;
    const direct = idx[text];
    if (direct) {
      out[raw] = matchCase(text, direct);
      continue;
    }
    // sufixos de pontuação comuns
    const m = text.match(/^(.*?)([.:!?…]+)$/);
    if (m && idx[m[1]]) out[raw] = `${matchCase(m[1], idx[m[1]])}${m[2]}`;
  }
  return out;
}
