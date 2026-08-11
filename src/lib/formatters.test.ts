import { describe, it, expect } from "vitest";
import { formatDate, legacyToISO, isLegacyDate, ddmmFromDate, todayISO } from "./formatters";

describe("التواريخ", () => {
  it("todayISO يرجع صيغة ISO", () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("formatDate يعرض ISO بصيغة DD/MM/YYYY ويترك القيم الأخرى كما هي", () => {
    expect(formatDate("2026-03-15")).toBe("15/03/2026");
    expect(formatDate("15/03/2026")).toBe("15/03/2026");
    expect(formatDate("")).toBe("");
  });

  it("legacyToISO يحول الصيغة القديمة فقط", () => {
    expect(legacyToISO("15/03/2026")).toBe("2026-03-15");
    expect(legacyToISO("2026-03-15")).toBe("2026-03-15");
  });

  it("isLegacyDate يميز الصيغة القديمة", () => {
    expect(isLegacyDate("15/03/2026")).toBe(true);
    expect(isLegacyDate("2026-03-15")).toBe(false);
  });

  it("ddmmFromDate يقبل ISO والصيغة القديمة معاً", () => {
    expect(ddmmFromDate("2026-03-15")).toBe("1503");
    expect(ddmmFromDate("15/03/2026")).toBe("1503");
    expect(ddmmFromDate("غير صالح")).toBe("0000");
  });
});
