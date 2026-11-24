import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ImageOff, Loader2 } from "lucide-react";
import { getProjectThumbnail, readProjectThumbnailSource, saveProjectThumbnail } from "@/lib/project-thumbnail.functions";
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
  const readStored = useServerFn(getProjectThumbnail);
  const qc = useQueryClient();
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
      setVisible(Boolean(entry?.isIntersecting));
    }, { rootMargin: "0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const imageUrl = captured ?? (url !== failedUrl ? url : null);
  useEffect(() => {
    if (!versionId || !needsProjectThumbnail(versionId, imageUrl) || failed || (!visible && !sourceHtml)) { setBusy(false); return; }
    let cancelled = false;
    const controller = new AbortController();
    const requestSignal = () => AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    const job = async () => {
      if (cancelled) return;
      setBusy(true);
      try {
        const key = ["project-thumbnail", projectId, versionId];
        const stored = await qc.fetchQuery({ queryKey: key, queryFn: ({ signal }) => readStored({ data: { projectId, versionId }, signal: AbortSignal.any([signal, requestSignal()]) }), staleTime: 50 * 60_000, retry: false });
        if (cancelled) return;
        if (stored.url && stored.url !== failedUrl) { setCaptured(stored.url); return; }
        const html = sourceHtml || (await readSource({ data: { projectId, versionId }, signal: requestSignal() })).html;
        if (!html || cancelled) { if (!cancelled) setFailed(true); return; }
        const { captureProjectThumbnail } = await import("./project-thumbnail-capture");
        const shot = await captureProjectThumbnail(html);
        if (!shot || cancelled) { if (!cancelled) setFailed(true); return; }
        const result = await save({ data: { projectId, versionId, jpeg: shot }, signal: requestSignal() });
        qc.setQueryData(key, result);
        if (!cancelled) { setCaptured(result.url); onSavedRef.current?.(result.url); }
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setBusy(false);
      }
    };
    captureQueue = captureQueue.catch(() => null).then(job);
    return () => { cancelled = true; controller.abort(); };
  }, [projectId, versionId, imageUrl, sourceHtml, visible, failed, failedUrl, readSource, readStored, save, qc]);
  return (
    <span ref={container} className="relative flex h-full w-full items-center justify-center overflow-hidden bg-muted text-muted-foreground">
      {imageUrl ? <img src={imageUrl} alt="" loading="lazy" className="h-full w-full object-cover object-top" onError={() => { setCaptured(null); setFailedUrl(imageUrl); }} />
        : busy ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Preparando prévia" />
        : <ImageOff className="h-4 w-4" aria-label={versionId ? "Prévia indisponível" : "Projeto sem tela gerada"} />}
    </span>
  );
}