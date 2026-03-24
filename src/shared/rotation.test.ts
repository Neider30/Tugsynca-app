import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHIFT_SETTINGS,
  getCycleInfo,
  getRotationDateKeyFromSchedule,
  getZoneForTug,
  suggestTugForTerminal,
} from "@/src/shared/rotation";

describe("rotation 3-3-3", () => {
  it("computes cycle/day for base date and cycle boundaries", () => {
    const start = new Date("2026-02-13T08:00:00");
    const plus3 = new Date("2026-02-16T08:00:00");
    const plus6 = new Date("2026-02-19T08:00:00");

    expect(getCycleInfo(DEFAULT_SHIFT_SETTINGS, start)).toMatchObject({
      cycle: 0,
      dayInCycle: 0,
      diffDays: 0,
    });

    expect(getCycleInfo(DEFAULT_SHIFT_SETTINGS, plus3)).toMatchObject({
      cycle: 1,
      dayInCycle: 0,
      diffDays: 3,
    });

    expect(getCycleInfo(DEFAULT_SHIFT_SETTINGS, plus6)).toMatchObject({
      cycle: 2,
      dayInCycle: 0,
      diffDays: 6,
    });
  });

  it("supports dates before start date", () => {
    const previous = new Date("2026-02-12T12:00:00");

    expect(getCycleInfo(DEFAULT_SHIFT_SETTINGS, previous)).toMatchObject({
      cycle: 2,
      dayInCycle: 2,
      diffDays: -1,
    });
  });

  it("rotates tug zones every 3 days", () => {
    const start = new Date("2026-02-13T08:00:00");
    const plus3 = new Date("2026-02-16T08:00:00");

    expect(getZoneForTug(DEFAULT_SHIFT_SETTINGS, "GPC TESORO", start)).toBe("SPRC");
    expect(getZoneForTug(DEFAULT_SHIFT_SETTINGS, "GPC TESORO", plus3)).toBe("CTC");
  });

  it("does not rotate before 08:00 on change day", () => {
    const beforeCutoff = new Date("2026-02-16T07:59:00");
    const atCutoff = new Date("2026-02-16T08:00:00");

    expect(getCycleInfo(DEFAULT_SHIFT_SETTINGS, beforeCutoff)).toMatchObject({
      cycle: 0,
      dayInCycle: 2,
      diffDays: 2,
    });

    expect(getCycleInfo(DEFAULT_SHIFT_SETTINGS, atCutoff)).toMatchObject({
      cycle: 1,
      dayInCycle: 0,
      diffDays: 3,
    });
  });

  it("maps schedule datetime to rotation dateKey with 08:00 cutoff", () => {
    expect(getRotationDateKeyFromSchedule("2026-02-16", "07:59")).toBe("2026-02-15");
    expect(getRotationDateKeyFromSchedule("2026-02-16", "08:00")).toBe("2026-02-16");
  });

  it("suggests tug according to terminal zone map", () => {
    expect(suggestTugForTerminal(DEFAULT_SHIFT_SETTINGS, "2026-02-13", "CTC")).toBe("GPC BARU");
    expect(suggestTugForTerminal(DEFAULT_SHIFT_SETTINGS, "2026-02-13", "SPRC")).toBe("GPC TESORO");
    expect(suggestTugForTerminal(DEFAULT_SHIFT_SETTINGS, "2026-02-13", "EDURBE")).toBe("GPC TESORO");
  });

  it("falls back to CTC zone for unknown terminal", () => {
    expect(suggestTugForTerminal(DEFAULT_SHIFT_SETTINGS, "2026-02-13", "UNKNOWN")).toBe(
      "GPC BARU"
    );
  });
});
