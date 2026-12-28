/**
 * Preview Portal Container
 * ------------------------
 * Contexto que expõe um elemento DOM dentro da árvore do preview para servir
 * como `container` dos Portais Radix (Dialog, Sheet, Dropdown, Popover,
 * Tooltip, Select, Context Menu, etc). Quando o hook retorna `undefined`,
 * os componentes usam o comportamento padrão do Radix (document.body) —
 * portanto o painel administrativo da Nexora permanece inalterado.
 *
 * Uso:
 *   const [node, setNode] = React.useState<HTMLElement | null>(null);
 *   <PreviewPortalProvider container={node}>
 *     <div ref={setNode as never} />
 *     ...preview...
 *   </PreviewPortalProvider>
 */
import * as React from "react";

const Ctx = React.createContext<HTMLElement | null | undefined>(undefined);

export function PreviewPortalProvider({
  container,
  children,
}: {
  container: HTMLElement | null;
  children: React.ReactNode;
}) {
  return <Ctx.Provider value={container}>{children}</Ctx.Provider>;
}

/** Retorna o container atual (ou `undefined` se fora do preview). */
export function usePortalContainer(): HTMLElement | undefined {
  const v = React.useContext(Ctx);
  return v ?? undefined;
}
