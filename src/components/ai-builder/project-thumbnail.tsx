import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ImageOff, Loader2 } from "lucide-react";
import { readProjectThumbnailSource, saveProjectThumbnail } from "@/lib/project-thumbnail.functions";
import { needsProjectThumbnail } from "@/lib/project-thumbnail";

// A single capture at a time keeps large galleries light on phones.
let captureQueue: Promise<unknown> = Promise.resolve();

export function ProjectThumbnail({ projectId, versionId, url, sourceHtml, onSaved }: {
  projectId: string;
  versionId: string | null;
  url: string | null;
  sourceHtml?: string;
  onSaved?: (url: string) => void;
}) {
  const readSource = useServerFn(readProjectThumbnailSource);
  const save = useServerFn(saveProjectThumbnail);
  const container = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [captured, setCaptured] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;
  useEffect(() => {
    setCaptured(null);
    setFailed(false);
    setFailedUrl(null);
  }, [projectId, versionId]);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "120px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const imageUrl = captured ?? (url !== failedUrl ? url : null);
  useEffect(() => {
    if (!versionId || !needsProjectThumbnail(versionId, imageUrl) || failed || (!visible && !sourceHtml)) return;
    let cancelled = false;
    setBusy(true);
    const job = async () => {
      if (cancelled) return;
      try {
        const html = sourceHtml || (await readSource({ data: { projectId, versionId } })).html;
        if (!html || cancelled) { if (!cancelled) setFailed(true); return; }
        const { captureProjectThumbnail } = await import("./project-thumbnail-capture");
        const shot = await captureProjectThumbnail(html);
        if (!shot || cancelled) { if (!cancelled) setFailed(true); return; }
        const result = await save({ data: { projectId, versionId, jpeg: shot } });
        if (!cancelled) { setCaptured(result.url); onSavedRef.current?.(result.url); }
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setBusy(false);
      }
    };
    captureQueue = captureQueue.catch(() => null).then(job);
    return () => { cancelled = true; };
  }, [projectId, versionId, imageUrl, sourceHtml, visible, failed, readSource, save]);
  return (
    <span ref={container} className="relative flex h-full w-full items-center justify-center overflow-hidden bg-muted text-muted-foreground">
      {imageUrl ? <img src={imageUrl} alt="" loading="lazy" className="h-full w-full object-cover object-top" onError={() => { setCaptured(null); setFailedUrl(imageUrl); }} />
        : busy ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Preparando prévia" />
        : <ImageOff className="h-4 w-4" aria-label={versionId ? "Prévia indisponível" : "Projeto sem tela gerada"} />}
    </span>
  );
}