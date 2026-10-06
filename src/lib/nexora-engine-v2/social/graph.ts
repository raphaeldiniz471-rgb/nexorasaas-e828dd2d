/** Sub 3 — Graph & Feed Engine: seguidores, bloqueios, curtidas, comentários em árvore, feed por cursor e notificações. */
export interface Post { id: string; author: string; text: string; at: number }
export interface Comment { id: string; postId: string; parentId: string | null; author: string; text: string; at: number }
export interface Notice { to: string; kind: "follow" | "like" | "comment" | "mention"; from: string; ref: string; at: number }

export function createGraph() {
  const follows = new Set<string>(), blocks = new Set<string>(), likes = new Map<string, Set<string>>();
  const posts: Post[] = [], comments: Comment[] = [], notices: Notice[] = [];
  const e = (a: string, b: string) => `${a}>${b}`;
  const blocked = (a: string, b: string) => blocks.has(e(a, b)) || blocks.has(e(b, a));
  const notify = (n: Notice) => { if (n.to !== n.from && !blocked(n.to, n.from)) notices.push(n); };
  const mentions = (text: string) => [...new Set([...text.matchAll(/@([a-z0-9_]{2,30})/gi)].map((m) => m[1]!.toLowerCase()))];
  let seq = 0; const id = (p: string) => `${p}${++seq}`;
  const api = {
    follow(a: string, b: string, at = Date.now()) { if (a === b) throw new Error("SELF_FOLLOW"); if (blocked(a, b)) throw new Error("BLOCKED"); if (!follows.has(e(a, b))) { follows.add(e(a, b)); notify({ to: b, kind: "follow", from: a, ref: a, at }); } },
    unfollow(a: string, b: string) { follows.delete(e(a, b)); },
    block(a: string, b: string) { blocks.add(e(a, b)); follows.delete(e(a, b)); follows.delete(e(b, a)); },
    isFollowing: (a: string, b: string) => follows.has(e(a, b)),
    isMutual: (a: string, b: string) => follows.has(e(a, b)) && follows.has(e(b, a)),
    post(author: string, text: string, at = Date.now()) {
      const t = text.trim(); if (!t || t.length > 5000) throw new Error("INVALID_TEXT");
      const p = { id: id("p"), author, text: t, at }; posts.push(p);
      mentions(t).forEach((u) => notify({ to: u, kind: "mention", from: author, ref: p.id, at })); return p;
    },
    like(user: string, postId: string, at = Date.now()) {
      const p = posts.find((x) => x.id === postId); if (!p) throw new Error("NOT_FOUND"); if (blocked(user, p.author)) throw new Error("BLOCKED");
      const s = likes.get(postId) ?? new Set(); if (s.has(user)) { s.delete(user); likes.set(postId, s); return false; }
      s.add(user); likes.set(postId, s); notify({ to: p.author, kind: "like", from: user, ref: postId, at }); return true;
    },
    likeCount: (postId: string) => likes.get(postId)?.size ?? 0,
    comment(author: string, postId: string, text: string, parentId: string | null = null, at = Date.now()) {
      const p = posts.find((x) => x.id === postId); if (!p) throw new Error("NOT_FOUND"); if (blocked(author, p.author)) throw new Error("BLOCKED");
      if (parentId && !comments.some((c) => c.id === parentId && c.postId === postId)) throw new Error("BAD_PARENT");
      const c = { id: id("c"), postId, parentId, author, text: text.trim(), at }; if (!c.text) throw new Error("INVALID_TEXT");
      comments.push(c); notify({ to: p.author, kind: "comment", from: author, ref: postId, at });
      mentions(c.text).forEach((u) => notify({ to: u, kind: "mention", from: author, ref: c.id, at })); return c;
    },
    thread(postId: string) {
      type Node = Comment & { replies: Node[] }; const map = new Map<string, Node>(); const roots: Node[] = [];
      comments.filter((c) => c.postId === postId).sort((a, b) => a.at - b.at).forEach((c) => map.set(c.id, { ...c, replies: [] }));
      map.forEach((n) => (n.parentId ? map.get(n.parentId)?.replies.push(n) : roots.push(n))); return roots;
    },
    /** Feed: próprios + seguidos, sem bloqueados, ordem (at desc, id desc), cursor opaco estável. */
    feed(user: string, limit = 20, cursor?: string) {
      const [cAt, cId] = cursor ? atob(cursor).split("|") : [];
      const list = posts.filter((p) => (p.author === user || follows.has(e(user, p.author))) && !blocked(user, p.author))
        .sort((a, b) => b.at - a.at || (b.id < a.id ? -1 : 1))
        .filter((p) => !cursor || p.at < +cAt! || (p.at === +cAt! && p.id < cId!));
      const items = list.slice(0, limit); const last = items[items.length - 1];
      return { items, next: list.length > limit && last ? btoa(`${last.at}|${last.id}`) : null };
    },
    notifications: (user: string) => notices.filter((n) => n.to === user).sort((a, b) => b.at - a.at),
  };
  return api;
}

/** SQL de produção equivalente (gerado pelo compilador do Sub 6). */
export const GRAPH_TABLES = ["follows", "blocks", "posts", "post_likes", "comments", "notifications"] as const;
