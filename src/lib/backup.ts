const NS = "cafe-alramal";
// جلسة الدخول لا تُصدَّر ولا تُستورد — خاصة بكل متصفح
const SESSION_KEY = `${NS}/session`;

export interface BackupFile {
  app: string;
  version: number;
  exportedAt: string;
  data: Record<string, unknown>;
}

export function createBackup(): BackupFile {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(`${NS}/`) || key === SESSION_KEY) continue;
    const raw = localStorage.getItem(key);
    if (raw == null) continue;
    try {
      data[key] = JSON.parse(raw);
    } catch {
      // قيمة تالفة في التخزين — تُستثنى من النسخة بدل إفساد الملف كاملاً
    }
  }
  return { app: NS, version: 1, exportedAt: new Date().toISOString(), data };
}

export function downloadBackup(): void {
  const backup = createBackup();
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${NS}-backup-${backup.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * يستبدل بيانات النظام بمحتوى النسخة الاحتياطية.
 * يعيد عدد السجلات المستوردة، ويرمي خطأً برسالة عربية إذا كان الملف غير صالح.
 * يجب إعادة تحميل الصفحة بعد النجاح حتى تُعاد تهيئة المخازن.
 */
export function restoreBackup(text: string): number {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("الملف ليس بصيغة JSON صحيحة");
  }
  const b = parsed as Partial<BackupFile>;
  if (b?.app !== NS || typeof b.data !== "object" || b.data === null) {
    throw new Error("الملف ليس نسخة احتياطية صالحة لهذا النظام");
  }
  const entries = Object.entries(b.data).filter(
    ([k]) => k.startsWith(`${NS}/`) && k !== SESSION_KEY,
  );
  if (entries.length === 0) throw new Error("النسخة الاحتياطية لا تحتوي على بيانات");
  for (const [k, v] of entries) {
    localStorage.setItem(k, JSON.stringify(v));
  }
  return entries.length;
}
