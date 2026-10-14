import { strToU8, zipSync } from "fflate";
import type { PresentationModel } from "./model";
import { readJpeg, type EmbeddedImage } from "../documents/render.server";

export type SlideImages = Map<string, { bytes: Uint8Array; img: EmbeddedImage }>;

/** Baixa as fotos dos slides (só JPEG RGB) para embutir no PPTX e no PDF. */
export async function fetchSlideImages(model: PresentationModel): Promise<SlideImages> {
  const out: SlideImages = new Map();
  await Promise.all(model.slides.map(async (slide, i) => {
    const url = slide.image?.url; if (!url || out.has(url)) return;
    try {
      const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 NexoraSlides" }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return;
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.length > 2_500_000) return;
      const img = readJpeg(bytes, `Im${i + 1}`);
      if (img) out.set(url, { bytes, img });
    } catch { /* sem imagem: layout textual */ }
  }));
  return out;
}

function picShape(id: number, rid: string, x: number, y: number, w: number, h: number) {
  return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Foto ${id}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/><a:srcRect/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
}
/** Encaixa a foto (cover) numa caixa preservando proporção via corte central. */
function fit(img: EmbeddedImage, w: number, h: number) { const r = img.width / img.height, br = w / h; return r > br ? { w: h * r, h } : { w, h: w / r }; }

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function textShape(id: number, text: string, x: number, y: number, w: number, h: number, size: number, color = "F7F3EA", bold = false) {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="pt-BR" sz="${size * 100}"${bold ? ' b="1"' : ""}><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Aptos"/></a:rPr><a:t>${esc(text)}</a:t></a:r><a:endParaRPr lang="pt-BR"/></a:p></p:txBody></p:sp>`;
}

export function presentationToPptx(model: PresentationModel, imgs: SlideImages = new Map()): string {
  const files: Record<string, Uint8Array> = {};
  const rels: string[] = [];
  const slides = model.slides.map((slide, index) => {
    const bulletText = slide.bullets?.map((item) => `• ${item}`).join("\n") || slide.body || "";
    const photo = slide.image ? imgs.get(slide.image.url) : undefined;
    let pic = ""; let tw = 7800000, ty = 1000000;
    if (photo) {
      files[`ppt/media/image${index + 1}.jpg`] = photo.bytes;
      rels[index] = `<Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${index + 1}.jpg"/>`;
      const full = slide.layout === "cover" || slide.layout === "image";
      const box = full ? { x: 0, y: 0, w: 9144000, h: 5143500 } : slide.layout === "split" ? { x: 4800000, y: 0, w: 4344000, h: 5143500 } : { x: 6300000, y: 900000, w: 2400000, h: 3300000 };
      pic = picShape(9, "rIdImg", box.x, box.y, box.w, box.h);
      if (full) pic += `<p:sp><p:nvSpPr><p:cNvPr id="10" name="Véu"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9144000" cy="5143500"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="0B0D11"><a:alpha val="62000"/></a:srgbClr></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`;
      else { tw = slide.layout === "split" ? 3900000 : 5400000; }
      if (slide.layout === "cover") ty = 1700000;
    }
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="12151A"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${pic}${textShape(2, slide.eyebrow || "NEXORA", 650000, ty - 560000, tw, 400000, 11, "49D6B2", true)}${textShape(3, slide.title, 650000, ty, tw, 1400000, index === 0 ? 34 : 27, "F7F3EA", true)}${textShape(4, bulletText, 650000, ty + 1550000, tw, 1800000, 15, "C8CED6")}${slide.image && photo ? textShape(11, `Foto: ${slide.image.author ?? slide.image.title} · ${slide.image.license ?? "ver fonte"}`.slice(0, 110), 650000, 4750000, 7800000, 300000, 8, "8A929C") : ""}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  });
  const overrides = slides.map((_, index) => `<Override PartName="/ppt/slides/slide${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join("");
  files["[Content_Types].xml"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>${overrides}</Types>`);
  files["_rels/.rels"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`);
  files["ppt/presentation.xml"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldIdLst>${slides.map((_, index) => `<p:sldId id="${256 + index}" r:id="rId${index + 1}"/>`).join("")}</p:sldIdLst><p:sldSz cx="9144000" cy="5143500" type="screen16x9"/></p:presentation>`);
  files["ppt/_rels/presentation.xml.rels"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${slides.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${index + 1}.xml"/>`).join("")}</Relationships>`);
  slides.forEach((slide, index) => { files[`ppt/slides/slide${index + 1}.xml`] = strToU8(slide); if (rels[index]) files[`ppt/slides/_rels/slide${index + 1}.xml.rels`] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels[index]}</Relationships>`); });
  const zipped = zipSync(files, { level: 6 });
  return Buffer.from(zipped).toString("base64");
}

export function presentationToPdf(model: PresentationModel, imgs: SlideImages = new Map()): string {
  const objects: string[] = [];
  const add = (body: string) => { objects.push(body); return objects.length; };
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const bold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const gs = add("<< /Type /ExtGState /ca 0.62 >>");
  const pageRefs: number[] = [];
  const xobj = new Map<string, number>();
  for (const [url, { img }] of imgs) xobj.set(url, add(`<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /${img.gray ? "DeviceGray" : "DeviceRGB"} /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.data.length} >>\nstream\n${img.data}\nendstream`));
  const escape = (text: string) => text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/·/g, "\xB7").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
  for (const slide of model.slides) {
    const lines: string[] = [slide.eyebrow || "NEXORA", slide.title, ...(slide.bullets ?? (slide.body ? [slide.body] : []))].flatMap((line) => line.match(/.{1,76}(?:\s|$)/g) ?? [line]);
    const photo = slide.image ? imgs.get(slide.image.url) : undefined;
    const full = slide.layout === "cover" || slide.layout === "image";
    const commands = ["0.071 0.082 0.102 rg 0 0 960 540 re f"];
    let wrap = 76;
    if (photo) {
      const box = full ? [0, 0, 960, 540] : slide.layout === "split" ? [504, 0, 456, 540] : [660, 110, 250, 340];
      const f = fit(photo.img, box[2], box[3]);
      commands.push(`q ${box[0]} ${box[1]} ${box[2]} ${box[3]} re W n ${f.w.toFixed(1)} 0 0 ${f.h.toFixed(1)} ${(box[0] + (box[2] - f.w) / 2).toFixed(1)} ${(box[1] + (box[3] - f.h) / 2).toFixed(1)} cm /Im 0 0 0 0 Do Q`.replace("/Im 0 0 0 0 Do", `/${photo.img.key} Do`));
      if (full) commands.push("q /GS1 gs 0.043 0.051 0.067 rg 0 0 960 540 re f Q"); else wrap = slide.layout === "split" ? 40 : 54;
      commands.push(`0.54 0.57 0.61 rg BT /F1 8 Tf 60 22 Td (${escape(`Foto: ${slide.image?.author ?? slide.image?.title ?? ""} - ${slide.image?.license ?? "ver fonte"}`.slice(0, 110))}) Tj ET`);
    }
    const wrapped = [slide.eyebrow || "NEXORA", slide.title, ...(slide.bullets ?? (slide.body ? [slide.body] : []))].flatMap((line, k) => k < 2 ? [line] : (line.match(new RegExp(`.{1,${wrap}}(?:\\s|$)`, "g")) ?? [line]));
    lines.splice(0, lines.length, ...wrapped);
    commands.push("0.286 0.839 0.698 rg BT /F2 12 Tf 60 470 Td", `(${escape(lines[0] || "")}) Tj ET`, `0.969 0.953 0.918 rg BT /F2 ${wrap < 76 ? 24 : 29} Tf 60 415 Td`);
    const tl = (lines[1] || "").match(new RegExp(`.{1,${Math.round(wrap * 0.55)}}(?:\\s|$)`, "g")) ?? [lines[1] || ""];
    tl.slice(0, 2).forEach((t, k) => commands.push(`${k ? "0 -32 Td " : ""}(${escape(t.trim())}) Tj`));
    commands.push("ET", "0.784 0.808 0.839 rg BT /F1 15 Tf 60 330 Td");
    lines.slice(2, 12).forEach((line, index) => commands.push(`${index ? "0 -25 Td" : ""}(${escape(line)}) Tj`));
    commands.push("ET");
    const stream = commands.join("\n");
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const xo = photo && slide.image ? `/XObject << /${photo.img.key} ${xobj.get(slide.image.url)} 0 R >> ` : "";
    const page = add(`<< /Type /Page /Parent PAGES /MediaBox [0 0 960 540] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> ${xo}/ExtGState << /GS1 ${gs} 0 R >> >> /Contents ${content} 0 R >>`);
    pageRefs.push(page);
  }
  const pages = add(`<< /Type /Pages /Kids [${pageRefs.map((ref) => `${ref} 0 R`).join(" ")}] /Count ${pageRefs.length} >>`);
  pageRefs.forEach((ref) => { objects[ref - 1] = objects[ref - 1].replace("PAGES", `${pages} 0 R`); });
  const catalog = add(`<< /Type /Catalog /Pages ${pages} 0 R >>`);
  let pdf = "%PDF-1.4\n"; const offsets = [0];
  objects.forEach((body, index) => { offsets.push(pdf.length); pdf += `${index + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n `).join("\n")}\ntrailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, "binary").toString("base64");
}