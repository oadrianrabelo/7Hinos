// Cronômetro do pregador: funções puras, testadas.

import type { Timer } from "./types";

export function elapsedMs(timer: Timer, now: number): number {
  return timer.elapsedMs + (timer.startedAt !== null ? Math.max(0, now - timer.startedAt) : 0);
}

/** "12:05", "1:02:03"; com `-` quando passou do tempo combinado. */
export function timerText(ms: number): string {
  const negative = ms < 0;
  const total = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  const text = h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${String(m).padStart(2, "0")}:${s}`;
  return negative ? `-${text}` : text;
}

export interface TimerView {
  /** "Faltam", "Passou" ou "Tempo" (sem tempo combinado). */
  label: string;
  text: string;
  /** Há tempo combinado: o retorno mostra em vermelho. */
  limited: boolean;
  warn: boolean;
  over: boolean;
}

/**
 * O que mostrar: com tempo combinado, quanto falta (e quanto passou depois
 * de estourar); sem, o tempo corrido.
 */
export function timerDisplay(timer: Timer, now: number): TimerView {
  const elapsed = elapsedMs(timer, now);
  if (timer.limitMs === null) return { label: "Tempo", text: timerText(elapsed), limited: false, warn: false, over: false };
  const left = timer.limitMs - elapsed;
  const over = left < 0;
  return {
    label: over ? "Passou" : "Faltam",
    text: timerText(Math.abs(left)),
    limited: true,
    warn: !over && left <= 5 * 60_000,
    over,
  };
}

/** Lê um horário digitado: "10:10", "10h10", "10.10", "1010" ou só "10". */
export function parseClock(text: string): { hours: number; minutes: number } | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, "");
  const m = /^(\d{1,2})(?:[:h.](\d{1,2})?)?$/.exec(t) ?? /^(\d{1,2})(\d{2})$/.exec(t);
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = m[2] ? Number(m[2]) : 0;
  if (hours > 23 || minutes > 59) return null;
  return { hours, minutes };
}

/** Mais que isso no dia seguinte é engano (o horário já passou hoje). */
const NEXT_DAY_MAX_MS = 12 * 3600_000;

/**
 * Quanto falta até o horário de término, a partir de agora. Um horário que já
 * passou conta como de madrugada (culto de virada) só se ficar a menos de 12 h;
 * senão volta `passed` para avisar a pessoa.
 */
export function msUntilClock(text: string, now: Date): { ms: number } | { error: "invalid" | "passed" } {
  const clock = parseClock(text);
  if (!clock) return { error: "invalid" };
  const end = new Date(now);
  end.setHours(clock.hours, clock.minutes, 0, 0);
  let ms = end.getTime() - now.getTime();
  if (ms <= 0) {
    end.setDate(end.getDate() + 1);
    ms = end.getTime() - now.getTime();
    if (ms > NEXT_DAY_MAX_MS) return { error: "passed" };
  }
  return { ms };
}

/** "10:10": a hora em que o cronômetro chega a zero, se estiver andando. */
export function endClock(timer: Timer, now: number): string | null {
  if (timer.limitMs === null || timer.startedAt === null) return null;
  const left = timer.limitMs - elapsedMs(timer, now);
  if (left < 0) return null;
  // Arredonda ao segundo: o começo do cronômetro atrasa alguns milissegundos.
  const end = new Date(Math.round((now + left) / 1000) * 1000);
  return `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`;
}
