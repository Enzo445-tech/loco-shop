// Étiquette de démonstration (commandes de test « démo ») : un PDF 10 × 15 cm fait ici, rien n'est acheté chez Sendcloud.
const ascii = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '?');
const pdfText = (s) => ascii(s).replace(/[\\()]/g, (m) => `\\${m}`);

export function demoLabelPdf(lines) {
  const w = 283; const h = 425;
  const ops = ['0 0 0 RG 3 w 10 10 263 405 re S', '0.85 g 10 365 263 50 re f 0 g',
    `BT /F2 13 Tf 22 385 Td (${pdfText('ETIQUETTE DE DEMONSTRATION')}) Tj ET`];
  let y = 340;
  for (const [size, text] of lines) {
    ops.push(`BT /F${size >= 14 ? 2 : 1} ${size} Tf 22 ${y} Td (${pdfText(text).slice(0, 44)}) Tj ET`);
    y -= size + 8;
  }
  // faux code-barres
  let x = 30; ops.push('0 g');
  for (let i = 0; i < 60; i += 1) { const bw = (i * 7) % 3 + 1; if (i % 2 === 0) ops.push(`${x} 40 ${bw} 60 re f`); x += bw + 1.2; }
  ops.push(`BT /F1 9 Tf 30 26 Td (${pdfText('Aucune etiquette achetee - ne pas deposer')}) Tj ET`);
  const content = ops.join('\n');
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
  let out = '%PDF-1.4\n'; const off = [];
  objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}
