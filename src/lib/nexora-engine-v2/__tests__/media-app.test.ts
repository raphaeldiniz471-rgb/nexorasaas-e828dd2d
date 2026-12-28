import { describe, it, expect } from "vitest";
import { extractMediaItems, mediaType, embedUrl, isVideoApp } from "../media-app";
import { detectAppKind, renderAppV2 } from "../apps";

const P = `Crie um app de música estilo Spotify chamado Onda Sonora.
- Noite Clara - Luna Reis - gênero: Pop - 3:42 - https://cdn.ex.com/noite.mp3
- Rio Azul - Banda Sul - gênero: Rock - https://cdn.ex.com/rio.ogg
- Faixa Futura - Ana - gênero: Pop`;

describe("Fase 1.2 — app de mídia", () => {
  it("detecta Spotify/Netflix como mídia", () => {
    expect(detectAppKind("app estilo spotify")).toBe("media");
    expect(detectAppKind("plataforma tipo netflix")).toBe("media");
  });
  it("extrai exatamente os 3 itens com link, artista, gênero e duração", () => {
    const it = extractMediaItems(P);
    expect(it.map((x) => x.name)).toEqual(["Noite Clara", "Rio Azul", "Faixa Futura"]);
    expect(it[0]).toMatchObject({ by: "Luna Reis", genre: "Pop", duration: "3:42", type: "audio" });
    expect(it[2].src).toBeNull();
  });
  it("classifica tipos de mídia e gera embed do YouTube", () => {
    expect(mediaType("https://x/a.m3u8")).toBe("hls");
    expect(mediaType("https://x/a.mp4")).toBe("video");
    expect(mediaType("https://x/page")).toBeNull();
    expect(embedUrl("https://youtu.be/abcdef12", "youtube")).toContain("/embed/abcdef12");
    expect(isVideoApp("app de filmes e séries")).toBe(true);
  });
  it("renderiza app de mídia isolado, sem tocar item sem arquivo", () => {
    const html = renderAppV2({ kind: "media", brand: "Onda Sonora", items: [], wa: "", prompt: P });
    expect(html).toContain('data-app="media"');
    expect(html).toContain("Painel do criador");
    const data = JSON.parse(html.match(/id="nx-data">(.*?)<\/script>/)![1]);
    expect(data.items).toHaveLength(3);
    expect(data.items[2].kind).toBeNull();
  });
});
