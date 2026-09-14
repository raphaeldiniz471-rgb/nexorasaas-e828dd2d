import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ensureWorkspaces } from "./workspace.functions";
import type { WorkspaceRole } from "./permissions";
import { can, type WorkspaceCapability } from "./permissions";

export type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  prefix: string;
  description: string | null;
  logoUrl: string | null;
  locale: string;
  timezone: string;
  status: string;
  role: WorkspaceRole;
  isOwner: boolean;
  createdAt: string;
};

const STORAGE_KEY = "nexora.workspace.active";

type Ctx = {
  workspaces: WorkspaceSummary[];
  active: WorkspaceSummary | null;
  activeId: string | null;
  role: WorkspaceRole | null;
  isLoading: boolean;
  error: string | null;
  select: (id: string) => void;
  refresh: () => Promise<void>;
  allows: (cap: WorkspaceCapability) => boolean;
};

const WorkspaceContext = createContext<Ctx | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const ensure = useServerFn(ensureWorkspaces);
  const [activeId, setActiveId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["workspaces"],
    queryFn: () => ensure({ data: {} }),
    staleTime: 30_000,
  });

  const workspaces = (query.data?.workspaces ?? []) as WorkspaceSummary[];

  useEffect(() => {
    if (!workspaces.length) return;
    const stored = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    const valid = workspaces.find((w) => w.id === (activeId ?? stored));
    const next = valid ?? workspaces[0]!;
    if (next.id !== activeId) setActiveId(next.id);
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, next.id);
  }, [workspaces, activeId]);

  const select = useCallback(
    (id: string) => {
      if (id === activeId) return;
      if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, id);
      setActiveId(id);
      // Trocar de workspace descarta os dados do anterior: nada vaza entre espaços.
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === "workspace" });
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === "workspace" });
    },
    [activeId, queryClient],
  );

  const refresh = useCallback(async () => {
    await query.refetch();
    await queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === "workspace" });
  }, [query, queryClient]);

  const active = useMemo(
    () => workspaces.find((w) => w.id === activeId) ?? null,
    [workspaces, activeId],
  );

  const value = useMemo<Ctx>(
    () => ({
      workspaces,
      active,
      activeId: active?.id ?? null,
      role: active?.role ?? null,
      isLoading: query.isLoading,
      error: query.error instanceof Error ? query.error.message : null,
      select,
      refresh,
      allows: (cap: WorkspaceCapability) => (active ? can(active.role, cap) : false),
    }),
    [workspaces, active, query.isLoading, query.error, select, refresh],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): Ctx {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace precisa estar dentro de WorkspaceProvider");
  return ctx;
}
