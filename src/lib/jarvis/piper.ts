// Voz Piper (pt_BR-faber-medium): neural, local e grátis. Baixa em segundo plano e fica no cache do aparelho (OPFS).
// Qualquer falha devolve null — quem chama usa a voz nativa. Nunca bloqueia a tela.
const VOICE = "pt_BR-faber-medium" as const;
let ready = false;
let warming: Promise<boolean> | null = null;

const lib = () => import("@diffusionstudio/vits-web");
const supported = () =>
  typeof window !== "undefined" && typeof WebAssembly === "object" && !!navigator.storage?.getDirectory;

export function warmPiper(): Promise<boolean> {
  if (ready) return Promise.resolve(true);
  if (warming) return warming;
  if (!supported()) return Promise.resolve(false);
  warming = (async () => {
    try {
      const t = await lib();
      if (!(await t.stored()).includes(VOICE)) await t.download(VOICE);
      ready = true;
      void t.predict({ text: "Oi.", voiceId: VOICE }).catch(() => {}); // aquece motor/fonemizador
      return true;
    } catch { warming = null; return false; }
  })();
  return warming;
}

export const piperReady = () => ready;

export async function piperSpeak(text: string): Promise<Blob | null> {
  if (!ready) return null;
  try {
    const t = await lib();
    const wav = await t.predict({ text, voiceId: VOICE });
    return wav?.size ? wav : null;
  } catch { return null; }
}
