function latin(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E\n]/g, "?");
}

function escapePdf(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export function createAssistantPdf(title: string, content: string): string {
  const lines = [title, "", ...latin(content).split(/\r?\n/)].flatMap((line) => {
    const words = line.split(/\s+/);
    const out: string[] = [];
    let current = "";
    for (const word of words) {
      if (`${current} ${word}`.trim().length > 86) { out.push(current); current = word; }
      else current = `${current} ${word}`.trim();
    }
    out.push(current);
    return out;
  }).slice(0, 80);
  const stream = lines.map((line, index) => `${index === 0 ? "/F1 18 Tf" : "/F1 10 Tf"}\n(${escapePdf(line)}) Tj\n0 -${index === 0 ? 26 : 14} Td`).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length + 16} >>\nstream\nBT\n48 744 Td\n${stream}\nET\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(pdf.length); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return btoa(pdf);
}