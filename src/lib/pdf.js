// Turns a part of the page into a PDF file and shares or downloads it.
// window.print() does nothing inside an iPhone home-screen app, so the
// summary export builds the file itself (an image of the page, A4 pages)
// and hands it to the phone's share sheet (save to Files, WhatsApp, ...).
export async function exportPdf(el, fileName) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')]);
  const canvas = await html2canvas(el, {
    scale: Math.min(2, window.devicePixelRatio || 1) * 1.5,
    backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
    useCORS: true,
    ignoreElements: (n) => n.classList?.contains('noprint'),
    windowWidth: el.scrollWidth,
    onclone: (d) => d.documentElement.classList.add('pdf-export'),
  });
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), margin = 8;
  const w = pw - margin * 2;
  const pxPerMm = canvas.width / w;
  const sliceH = Math.floor((ph - margin * 2) * pxPerMm);
  // page breaks fall between blocks (cards, titles), never through a line of text
  const k = canvas.height / el.scrollHeight, top = el.getBoundingClientRect().top;
  const cuts = [...el.querySelectorAll(':scope > *, :scope .card > *')].filter((n) => !n.classList.contains('sec')).map((n) => Math.round((n.getBoundingClientRect().bottom - top) * k)).filter((v) => v > 0).sort((a, b) => a - b);
  for (let y = 0, page = 0; y < canvas.height; page++) {
    let h = Math.min(sliceH, canvas.height - y);
    if (y + h < canvas.height) { const c = cuts.filter((v) => v > y + sliceH * 0.5 && v <= y + sliceH).pop(); if (c) h = c - y; }
    const part = document.createElement('canvas'); part.width = canvas.width; part.height = h;
    const ctx = part.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, part.width, h); ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    if (page) pdf.addPage();
    pdf.addImage(part.toDataURL('image/jpeg', 0.9), 'JPEG', margin, margin, w, h / pxPerMm);
    y += h;
  }
  const blob = pdf.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: fileName }); return 'shared'; }
    catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'downloaded';
}
