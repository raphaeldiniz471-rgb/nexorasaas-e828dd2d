/**
 * NEXORA — DIFF REAL (client-safe, puro).
 * Diff de linhas por LCS. Usado por versões, arquivos e change sets.
 */
export type DiffLine = { type: "add" | "del" | "ctx"; text: string; a?: number; b?: number };

export type DiffResult = {
  added: number;
  removed: number;
  changed: number;
  lines: DiffLine[];
  truncated: boolean;
};

const MAX_LINES = 4000;

export function diffText(before: string, after: string, maxLines = 600): DiffResult {
  const a = before.split("\n").slice(0, MAX_LINES);
  const b = after.split("\n").slice(0, MAX_LINES);

  // LCS table (limitada para não estourar memória em arquivos grandes)
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }

  const lines: DiffLine[] = [];
  let added = 0;
  let removed = 0;
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lines.push({ type: "ctx", text: a[i]!, a: i + 1, b: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      lines.push({ type: "del", text: a[i]!, a: i + 1 });
      removed++;
      i++;
    } else {
      lines.push({ type: "add", text: b[j]!, b: j + 1 });
      added++;
      j++;
    }
  }
  while (i < n) {
    lines.push({ type: "del", text: a[i]!, a: i + 1 });
    removed++;
    i++;
  }
  while (j < m) {
    lines.push({ type: "add", text: b[j]!, b: j + 1 });
    added++;
    j++;
  }

  // Mantém apenas hunks relevantes (3 linhas de contexto)
  const keep = new Set<number>();
  lines.forEach((l, idx) => {
    if (l.type === "ctx") return;
    for (let k = Math.max(0, idx - 3); k <= Math.min(lines.length - 1, idx + 3); k++) keep.add(k);
  });
  const compact = lines.filter((_, idx) => keep.has(idx));
  const truncated = compact.length > maxLines;

  return {
    added,
    removed,
    changed: Math.min(added, removed),
    lines: truncated ? compact.slice(0, maxLines) : compact,
    truncated,
  };
}

export type FileStatus = "new" | "changed" | "removed" | "unchanged";

export function diffFileSets(
  previous: { path: string; content: string }[],
  current: { path: string; content: string }[],
): { path: string; status: FileStatus; added: number; removed: number }[] {
  const prev = new Map(previous.map((f) => [f.path, f.content]));
  const cur = new Map(current.map((f) => [f.path, f.content]));
  const out: { path: string; status: FileStatus; added: number; removed: number }[] = [];

  for (const [path, content] of cur) {
    const before = prev.get(path);
    if (before === undefined) {
      out.push({ path, status: "new", added: content.split("\n").length, removed: 0 });
    } else if (before !== content) {
      const d = diffText(before, content, 1);
      out.push({ path, status: "changed", added: d.added, removed: d.removed });
    } else {
      out.push({ path, status: "unchanged", added: 0, removed: 0 });
    }
  }
  for (const [path, content] of prev) {
    if (!cur.has(path)) out.push({ path, status: "removed", added: 0, removed: content.split("\n").length });
  }
  return out.sort((x, y) => x.path.localeCompare(y.path));
}
