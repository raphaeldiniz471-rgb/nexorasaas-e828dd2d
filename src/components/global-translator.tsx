import React, { useEffect, useRef } from "react";
import { useSettings } from "@/components/settings-provider";
import { staticDictionary } from "@/lib/i18n-dictionary";
import { patternTranslate } from "@/lib/i18n-patterns";

const CACHE_PREFIX = "nexora.i18n.";
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "SVG", "PATH", "TEXTAREA"]);
const MIN_LEN = 2;

type Dict = Record<string, string>;

function loadCache(lang: string): Dict {
  try {
    return JSON.parse(localStorage.getItem(CACHE_PREFIX + lang) || "{}") as Dict;
  } catch {
    return {};
  }
}

function saveCache(lang: string, dict: Dict) {
  try {
    localStorage.setItem(CACHE_PREFIX + lang, JSON.stringify(dict));
  } catch {
    /* quota */
  }
}

function isTranslatable(value: string) {
  const v = value.trim();
  if (v.length < MIN_LEN) return false;
  if (!/[a-zA-ZÀ-ÿ]{2,}/.test(v)) return false;
  if (/^https?:\/\//i.test(v)) return false;
  return true;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/[\s]+/g, " ").replace(/[.:!?…]+$/, "");

/** Busca tolerante: exata → sem pontuação final → case-insensitive. */
function lookup(dict: Dict, index: Dict, raw: string): string | undefined {
  const key = raw.trim();
  const direct = dict[key];
  if (direct) return direct;
  const hit = index[norm(key)];
  if (!hit) return undefined;
  const tail = key.match(/[.:!?…]+$/)?.[0] ?? "";
  const cased = /^[A-ZÀ-Ý]/.test(key) ? hit.charAt(0).toUpperCase() + hit.slice(1) : hit;
  return tail && !/[.:!?…]$/.test(cased) ? cased + tail : cased;
}


/**
 * Traduz toda a interface da Nexora para o idioma selecionado.
 * Apenas camada de apresentação: nenhum dado é alterado.
 */
export function GlobalTranslator() {
  const { language } = useSettings();
  const originals = useRef(new WeakMap<Node, string>());
  const attrOriginals = useRef(new WeakMap<Element, Record<string, string>>());
  const appliedTexts = useRef(new WeakMap<Node, string>());
  const appliedAttrs = useRef(new WeakMap<Element, Record<string, string>>());
  const pending = useRef(new Set<string>());
  const dict = useRef<Dict>({});
  const index = useRef<Dict>({});
  const failed = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const lang = language;
    let cancelled = false;
    pending.current = new Set();
    dict.current = lang === "pt-BR" ? {} : { ...staticDictionary(lang), ...loadCache(lang) };
    index.current = {};
    for (const [k, v] of Object.entries(dict.current)) index.current[norm(k)] = v;
    const remember = (extra: Dict) => {
      for (const [k, v] of Object.entries(extra)) index.current[norm(k)] = v;
    };
    failed.current = new Set();
    document.documentElement.lang = lang;

    const applyToTextNode = (node: Text) => {
      const original = originals.current.get(node) ?? node.nodeValue ?? "";
      if (!originals.current.has(node)) originals.current.set(node, original);
      if (!isTranslatable(original)) return;

      if (lang === "pt-BR") {
        if (node.nodeValue !== original) {
          appliedTexts.current.set(node, original);
          node.nodeValue = original;
        }
        return;
      }
      const key = original.trim();
      const hit = lookup(dict.current, index.current, key) ?? patternTranslate(lang, key);
      if (hit) {
        const next = original.replace(key, hit);
        if (node.nodeValue !== next) {
          appliedTexts.current.set(node, next);
          node.nodeValue = next;
        }
      } else {
        if (!failed.current.has(key)) pending.current.add(key);
      }
    };

    const applyToAttrs = (el: Element) => {
      const attrs = ["placeholder", "title", "aria-label", "alt"];
      let store = attrOriginals.current.get(el);
      if (!store) {
        store = {};
        for (const a of attrs) {
          const v = el.getAttribute(a);
          if (v) store[a] = v;
        }
        attrOriginals.current.set(el, store);
      }
      for (const [a, original] of Object.entries(store)) {
        if (!isTranslatable(original)) continue;
        if (lang === "pt-BR") {
          if (el.getAttribute(a) !== original) {
            const applied = appliedAttrs.current.get(el) ?? {};
            applied[a] = original;
            appliedAttrs.current.set(el, applied);
            el.setAttribute(a, original);
          }
          continue;
        }
        const hit = lookup(dict.current, index.current, original.trim()) ?? patternTranslate(lang, original.trim());
        if (hit && el.getAttribute(a) !== hit) {
          const applied = appliedAttrs.current.get(el) ?? {};
          applied[a] = hit;
          appliedAttrs.current.set(el, applied);
          el.setAttribute(a, hit);
        }
        else if (!failed.current.has(original.trim())) pending.current.add(original.trim());
      }
    };

    const walk = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) {
        const parent = (root as Text).parentElement;
        if (parent && !SKIP_TAGS.has(parent.tagName) && !parent.closest("[data-no-translate]")) {
          applyToTextNode(root as Text);
        }
        return;
      }
      if (root.nodeType !== Node.ELEMENT_NODE) return;
      const el = root as Element;
      if (SKIP_TAGS.has(el.tagName) || el.hasAttribute("data-no-translate")) return;

      applyToAttrs(el);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      while (walker.nextNode()) nodes.push(walker.currentNode as Text);
      for (const n of nodes) {
        const p = n.parentElement;
        if (!p || SKIP_TAGS.has(p.tagName) || p.closest("[data-no-translate]")) continue;
        applyToTextNode(n);
      }
      el.querySelectorAll("[placeholder],[title],[aria-label],img[alt]").forEach(applyToAttrs);
    };

    const flush = async () => {
      if (cancelled || lang === "pt-BR") return;
      const batch = Array.from(pending.current).slice(0, 100);
      if (!batch.length) return;
      batch.forEach((b) => pending.current.delete(b));
      try {
        const r = await fetch("/api/public/translate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ texts: batch, target: lang }),
        });
        const res = r.ok ? ((await r.json()) as { translations?: Dict }) : { translations: {} };
        if (cancelled) return;
        const got = res?.translations ?? {};
        batch.forEach((b) => {
          if (!got[b]) failed.current.add(b);
        });
        if (Object.keys(got).length) {
          dict.current = { ...dict.current, ...got };
          remember(got);
          saveCache(lang, dict.current);
          walk(document.body);
        }
      } catch {
        batch.forEach((b) => failed.current.add(b));
      }
      if (pending.current.size) schedule();
    };

    const schedule = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 250);
    };

    walk(document.body);
    if (pending.current.size) schedule();

    // Processa mutações fora da thread crítica de interação (abrir menus, etc.)
    const queue: Node[] = [];
    let idleHandle: number | null = null;
    const idle: (cb: () => void) => number =
      (window as any).requestIdleCallback
        ? (cb) => (window as any).requestIdleCallback(cb, { timeout: 200 })
        : (cb) => window.setTimeout(cb, 16);

    const drain = () => {
      idleHandle = null;
      const nodes = queue.splice(0, queue.length);
      for (const n of nodes) {
        if (n.isConnected) walk(n);
      }
      if (pending.current.size) schedule();
    };

    const enqueue = (n: Node) => {
      queue.push(n);
      if (idleHandle === null) idleHandle = idle(drain);
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "characterData" && m.target.nodeType === Node.TEXT_NODE) {
          const value = m.target.nodeValue ?? "";
          const ownTranslation = appliedTexts.current.get(m.target);
          if (ownTranslation === value) {
            appliedTexts.current.delete(m.target);
            continue;
          }
          originals.current.set(m.target, value);
          enqueue(m.target);
        }
        if (m.type === "attributes" && m.target.nodeType === Node.ELEMENT_NODE) {
          const el = m.target as Element;
          const name = m.attributeName;
          if (name) {
            const value = el.getAttribute(name) ?? "";
            const applied = appliedAttrs.current.get(el);
            if (applied?.[name] === value) {
              delete applied[name];
              continue;
            }
            const stored = attrOriginals.current.get(el) ?? {};
            if (value) stored[name] = value;
            attrOriginals.current.set(el, stored);
            enqueue(el);
          }
        }
        m.addedNodes.forEach((n) => enqueue(n));
      }
    });


    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "title", "aria-label", "alt"],
    });

    return () => {
      cancelled = true;
      observer.disconnect();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [language]);

  return null;
}
