import { useState } from "react";

/**
 * Rótulo adaptativo mobile-safe: nunca corta em "Moradia/Utilida...".
 * Quebra em palavras/barras e, se ainda assim faltar espaço, revela o texto
 * completo ao toque (mobile) ou hover (desktop).
 */
export function AdaptiveLabel({
  text,
  className = "",
  lines = 2,
}: {
  text: string;
  className?: string;
  lines?: 1 | 2 | 3;
}) {
  const [open, setOpen] = useState(false);
  const clamp = lines === 1 ? "line-clamp-1" : lines === 3 ? "line-clamp-3" : "line-clamp-2";
  // Permite quebra após "/" e "-" sem inserir caracteres visíveis.
  const soft = text.replace(/([/\-–])/g, "$1\u200B");
  return (
    <span
      title={text}
      onClick={(e) => {
        e.stopPropagation();
        setOpen((v) => !v);
      }}
      className={`inline-block break-words hyphens-auto ${open ? "" : clamp} ${className}`}
    >
      {soft}
    </span>
  );
}
