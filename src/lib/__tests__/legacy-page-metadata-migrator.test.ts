import { describe, expect, it } from "bun:test";
import {
  hasDocumentarySource,
  isPageMetaComplete,
  migrateLegacyPageMetadata,
  rebuildPageMeta,
} from "../legacy-page-metadata-migrator.server";

const legacyPage = { id: "p1", slug: "clientes", title: "Clientes", meta: { type: "crud", module: "clientes" } };

describe("legacy page metadata migrator", () => {
  it("projeto antigo sem metadata é reconstruído a partir do Frontend Manifest", () => {
    const meta = rebuildPageMeta(legacyPage, {
      frontendManifest: { screens: [{ route: "clientes", title: "Clientes", origin: "clientes", kind: "list" }] },
    });
    expect(meta).not.toBeNull();
    expect(isPageMetaComplete(meta)).toBe(true);
    expect(meta!.origin).toBe("frontend_manifest");
  });

  it("reconstrói a partir do Documento Mestre quando não há manifest", () => {
    const meta = rebuildPageMeta(legacyPage, { masterDocument: { identity: { name: "X" } } });
    expect(isPageMetaComplete(meta)).toBe(true);
    expect(meta!.origin).toBe("master_document");
  });

  it("bloqueia quando não existe nenhuma fonte documental", () => {
    expect(hasDocumentarySource({})).toBe(false);
    expect(rebuildPageMeta(legacyPage, {})).toBeNull();
  });

  it("projeto novo com metadata completa continua válido e não é migrado", async () => {
    const valid = {
      origin: "frontend_manifest",
      trace: { origin: "frontend_manifest" },
      why: "Tela oficial",
      evidence: ["frontend_manifest.screens:clientes"],
    };
    expect(isPageMetaComplete(valid)).toBe(true);
    const admin = makeAdmin([{ id: "p1", slug: "clientes", meta: valid }]);
    const rep = await migrateLegacyPageMetadata(admin, "proj");
    expect(rep.migrated).toEqual([]);
    expect(rep.alreadyValid).toEqual(["clientes"]);
  });

  it("metadata incompleta é rejeitada pelo contrato", () => {
    expect(isPageMetaComplete({ origin: "frontend_manifest", why: "x" })).toBe(false);
    expect(isPageMetaComplete({ origin: "inventada", trace: {}, why: "x", evidence: ["a"] })).toBe(false);
  });

  it("migração persiste metadata e libera o render do projeto antigo", async () => {
    const updates: Array<Record<string, unknown>> = [];
    const admin = makeAdmin([legacyPage], updates, {
      manifest: { frontend: { screens: [{ route: "clientes", title: "Clientes", origin: "clientes", kind: "list" }] } },
    });
    const rep = await migrateLegacyPageMetadata(admin, "proj");
    expect(rep.migrated).toEqual(["clientes"]);
    expect(rep.blocked).toEqual([]);
    expect(isPageMetaComplete(updates[0].meta)).toBe(true);
  });

  it("sem fonte documental alguma o bloqueio é explícito", async () => {
    const admin = makeAdmin([legacyPage], [], { manifest: {} }, null, []);
    const rep = await migrateLegacyPageMetadata(admin, "proj");
    expect(rep.migrated).toEqual([]);
    expect(rep.blocked[0].slug).toBe("clientes");
  });
});

/* stub mínimo do client Supabase usado pelo migrador */
function makeAdmin(
  pages: Array<Record<string, unknown>>,
  updates: Array<Record<string, unknown>> = [],
  spec: Record<string, unknown> | null = { manifest: {} },
  master: Record<string, unknown> | null = null,
  components: Array<{ page_id: string; type: string }> = [],
) {
  const chain = (result: unknown): any => {
    const obj: any = {
      select: () => chain(result),
      eq: () => chain(result),
      in: () => chain(result),
      order: () => chain(result),
      limit: () => chain(result),
      maybeSingle: async () => ({ data: result }),
      then: (res: (v: unknown) => unknown) => res({ data: result }),
    };
    return obj;
  };
  return {
    from(table: string) {
      if (table === "builder_pages") {
        return {
          select: () => chain(pages),
          update: (row: Record<string, unknown>) => { updates.push(row); return { eq: async () => ({ error: null }) }; },
        } as any;
      }
      if (table === "system_specs") return chain(spec);
      if (table === "project_master_documents") return chain(master);
      if (table === "page_components") return chain(components);
      return chain(null);
    },
  } as never;
}
