/** فتح نافذة طباعة بمحتوى HTML عربي RTL جاهز. */
export function printHtml(title: string, bodyHtml: string): boolean {
  const w = window.open("", "_blank", "width=420,height=640");
  if (!w) return false;
  w.document.write(`<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: "Cairo", "Segoe UI", Tahoma, sans-serif;
    font-size: 12px;
    color: #111;
    width: 80mm;
    margin: 0 auto;
    padding: 8px;
  }
  .center { text-align: center; }
  .muted { color: #555; }
  .bold { font-weight: 700; }
  .row { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }
  .sep { border-top: 1px dashed #999; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 3px 2px; text-align: right; }
  th { border-bottom: 1px solid #999; font-size: 11px; }
  td.num, th.num { text-align: left; direction: ltr; }
  .total { font-size: 15px; font-weight: 800; }
  @media print { body { width: auto; padding: 0; } }
</style>
</head>
<body>${bodyHtml}</body>
</html>`);
  w.document.close();
  w.focus();
  // مهلة قصيرة حتى تكتمل تهيئة النافذة قبل فتح حوار الطباعة
  setTimeout(() => {
    w.print();
  }, 300);
  return true;
}

export function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
