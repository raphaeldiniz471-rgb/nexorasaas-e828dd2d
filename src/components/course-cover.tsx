import { useState } from "react";
import { getCourseCover } from "@/lib/courseCovers";

type CourseCoverProps = {
  name: string;
  coverUrl?: string | null;
  className?: string;
  fallback?: React.ReactNode;
  eager?: boolean;
};

export function CourseCover({ name, coverUrl, className = "", fallback, eager = false }: CourseCoverProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = getCourseCover(name, coverUrl);

  if (!src || failed) return <>{fallback ?? <div className="grid h-full place-items-center bg-gradient-to-br from-primary/25 to-muted text-center"><span className="px-3 text-lg font-semibold">{name}</span></div>}</>;

  return (
    <div className={`group relative aspect-video w-full min-w-0 overflow-hidden bg-muted ${className}`}>
      {!loaded && <div className="absolute inset-0 animate-pulse bg-muted" aria-hidden="true" />}
      <img
        src={src}
        alt={`Capa do curso ${name}`}
        loading={eager ? "eager" : "lazy"}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover transition duration-200 motion-reduce:transition-none md:group-hover:scale-[1.02] ${loaded ? "opacity-100" : "opacity-0"}`}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-background/65 to-transparent" aria-hidden="true" />
    </div>
  );
}