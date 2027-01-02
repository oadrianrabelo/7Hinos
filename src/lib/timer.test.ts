import { describe, expect, it } from "vitest";
import { elapsedMs, endClock, msUntilClock, parseClock, timerDisplay, timerText } from "./timer";

describe("cronômetro", () => {
  it("soma o tempo corrido só enquanto corre", () => {
    expect(elapsedMs({ elapsedMs: 1000, startedAt: null, limitMs: null }, 99_999)).toBe(1000);
    expect(elapsedMs({ elapsedMs: 1000, startedAt: 10_000, limitMs: null }, 15_000)).toBe(6000);
  });

  it("formata minutos, horas e tempo estourado", () => {
    expect(timerText(65_000)).toBe("01:05");
    expect(timerText(3_723_000)).toBe("1:02:03");
    expect(timerText(-61_000)).toBe("-01:01");
  });

  it("com tempo combinado, mostra o que falta e avisa", () => {
    const base = { elapsedMs: 0, startedAt: 0, limitMs: 30 * 60_000 };
    expect(timerDisplay(base, 10 * 60_000)).toMatchObject({ label: "Faltam", text: "20:00", over: false, warn: false });
    expect(timerDisplay(base, 26 * 60_000).warn).toBe(true);
    expect(timerDisplay(base, 31 * 60_000)).toMatchObject({ label: "Passou", text: "01:00", over: true, warn: false });
    expect(timerDisplay({ ...base, limitMs: null }, 65_000)).toMatchObject({ label: "Tempo", text: "01:05", limited: false });
  });
});

describe("termina às", () => {
  const at = (h: number, m: number, s = 0) => new Date(2027, 0, 2, h, m, s);

  it("lê o horário de vários jeitos", () => {
    for (const text of ["10:10", "10h10", "10.10", "1010", " 10:10 "]) expect(parseClock(text)).toEqual({ hours: 10, minutes: 10 });
    expect(parseClock("10")).toEqual({ hours: 10, minutes: 0 });
    expect(parseClock("10h")).toEqual({ hours: 10, minutes: 0 });
    expect(parseClock("9:05")).toEqual({ hours: 9, minutes: 5 });
    for (const text of ["", "25:00", "10:60", "abc", "10:10:10"]) expect(parseClock(text)).toBeNull();
  });

  it("calcula quanto falta a partir de agora", () => {
    expect(msUntilClock("10:10", at(9, 38))).toEqual({ ms: 32 * 60_000 });
    expect(msUntilClock("10:10", at(9, 38, 30))).toEqual({ ms: 31 * 60_000 + 30_000 });
  });

  it("um horário que já passou hoje é aviso, não o dia seguinte", () => {
    expect(msUntilClock("9:30", at(9, 38))).toEqual({ error: "passed" });
    expect(msUntilClock("9:38", at(9, 38))).toEqual({ error: "passed" });
  });

  it("culto de virada: meia-noite e dez, às 23h50, é daqui a 20 minutos", () => {
    expect(msUntilClock("00:10", at(23, 50))).toEqual({ ms: 20 * 60_000 });
  });

  it("horário inválido", () => {
    expect(msUntilClock("25:00", at(9, 0))).toEqual({ error: "invalid" });
  });

  it("mostra a hora em que o cronômetro termina", () => {
    const now = at(9, 38).getTime();
    const timer = { elapsedMs: 0, startedAt: now + 4, limitMs: 32 * 60_000 };
    expect(endClock(timer, now + 1000)).toBe("10:10");
    expect(endClock({ ...timer, startedAt: null }, now)).toBeNull();
    expect(endClock({ ...timer, limitMs: null }, now)).toBeNull();
  });
});
