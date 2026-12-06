// Minimal self-contained PDF writer for transaction statements (no external service).
// ASCII text keeps byte offsets correct; non-ASCII unsupported by the base font is replaced.
export function downloadStatementPdf(rows) {
  const clean = s => String(s ?? "").normalize("NFKD").replace(/[^\x20-\x7E]/g, "?").replace(/[\\()]/g, "\\$&");
  const pages = [];
  for (let i = 0; i < rows.length; i += 25) pages.push(rows.slice(i, i + 25));
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  const ids = [];
  const line = (x,y,value,size=10) => `BT /F1 ${size} Tf 1 0 0 1 ${x} ${y} Tm (${clean(value)}) Tj ET\n`;
  pages.forEach((page, i) => {
    const pageId = objects.length + 1, streamId = pageId + 1;
    ids.push(pageId + " 0 R");
    let content = line(38,800,"SmartBank - Transaction statement",18) + line(38,780,`Filtered activity | Page ${i+1}/${pages.length} | ${new Date().toISOString().slice(0,10)}`);
    content += line(38,755,"Date / Reference / Type / Direction / Amount (INR) / Status",10);
    page.forEach((t,j) => {
      const y = 730 - j*27;
      content += line(38,y,`${String(t.createdAt||"").slice(0,10)}  ${t.transactionReference||"-"}  ${t.transactionType||"-"}  ${t.direction||"-"}  ${t.amount}  ${t.status}`,9);
      content += line(48,y-11,String(t.description||"").slice(0,95),8);
    });
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R >>`);
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}endstream`);
  });
  objects[1] = `<< /Type /Pages /Count ${pages.length} /Kids [${ids.join(" ")}] >>`;
  let file = "%PDF-1.4\n", offsets = [0];
  objects.forEach((o,i) => { offsets.push(file.length); file += `${i+1} 0 obj\n${o}\nendobj\n`; });
  const xref = file.length;
  file += `xref\n0 ${offsets.length}\n0000000000 65535 f \n` + offsets.slice(1).map(n => String(n).padStart(10,"0")+" 00000 n \n").join("") +
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const url = URL.createObjectURL(new Blob([file],{type:"application/pdf"}));
  const a = document.createElement("a"); a.href = url; a.download = "smartbank-statement.pdf"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url),1000);
}
