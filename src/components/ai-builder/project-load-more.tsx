import { Loader2, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ProjectLoadMore({ hasMore, loading, failed, onLoad }: {
  hasMore: boolean; loading: boolean; failed: boolean; onLoad: () => void;
}) {
  if (!hasMore) return null;
  return <div className="flex justify-center py-2"><Button variant="outline" size="sm" disabled={loading} onClick={onLoad}>
    {loading ? <Loader2 className="animate-spin" /> : <ChevronRight />}{failed ? "Tentar novamente" : "Mais projetos"}
  </Button></div>;
}