import { useServerFn } from "@tanstack/react-start";
import { useInfiniteQuery } from "@tanstack/react-query";
import { listMySites } from "@/lib/site-publish.functions";

export function useProjectPages() {
  const list = useServerFn(listMySites);
  const query = useInfiniteQuery({
    queryKey: ["my-sites", "pages"],
    initialPageParam: null as { updatedAt: string; id: string } | null,
    queryFn: ({ pageParam, signal }) => list({ data: { cursor: pageParam }, signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) }),
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
  return { ...query, items: query.data?.pages.flatMap((p) => p.items) ?? [], total: query.data?.pages[0]?.total ?? 0 };
}