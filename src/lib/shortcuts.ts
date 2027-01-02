// Atalhos de teclado da janela de controle: dá para conduzir o culto inteiro
// sem mouse (e sem depender de um mouse que falha). A tabela daqui é a mesma
// que aparece na tela de atalhos, para a ajuda nunca ficar diferente do app.

import type { Route } from "./state/nav.svelte";

export type ShortcutAction =
  | { kind: "next" }
  | { kind: "previous" }
  | { kind: "first" }
  | { kind: "last" }
  | { kind: "togglePlay" }
  | { kind: "blackout" }
  | { kind: "stop" }
  | { kind: "project" }
  | { kind: "openNext" }
  | { kind: "mode"; mode: "voice" | "playback" | "lyrics" }
  | { kind: "seek"; seconds: number }
  | { kind: "volume"; delta: number }
  | { kind: "textSize"; delta: number }
  | { kind: "restart" }
  | { kind: "search"; initial?: string }
  | { kind: "section"; route: Route["name"] }
  | { kind: "back" }
  | { kind: "help" }
  | { kind: "shortcuts" };

export interface KeyLike {
  key: string;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

/** Seções da barra lateral, na mesma ordem: Ctrl+1 é a primeira. */
export const SECTION_KEYS = ["home", "setlist", "roster", "hymnal", "bible", "decks", "screen", "draw", "collections"] as const satisfies readonly Route["name"][];

/**
 * Atalhos que também valem com o foco numa tela de projeção (alguém clicou
 * nela sem querer): a tela repassa a tecla à janela de controle.
 */
export const STAGE_KINDS: ReadonlySet<ShortcutAction["kind"]> = new Set([
  "next",
  "previous",
  "first",
  "last",
  "togglePlay",
  "blackout",
  "stop",
  "seek",
  "volume",
  "project",
  "openNext",
  "restart",
  "textSize",
]);

/** Passo do tamanho da letra do telão a cada Ctrl + ou Ctrl −. */
export const TEXT_STEP = 0.05;

/** Faixa do tamanho da letra (a mesma do controle nos Ajustes). */
export const TEXT_SCALE = { min: 0.6, max: 1.6 } as const;

/** Novo tamanho da letra do telão: dentro da faixa e sem casas a mais. */
export function nextTextScale(current: number, delta: number) {
  const next = Math.round((current + delta) * 100) / 100;
  return Math.min(TEXT_SCALE.max, Math.max(TEXT_SCALE.min, next));
}

/** Passo do volume a cada + ou −. */
export const VOLUME_STEP = 0.1;
/** Segundos que Shift + seta avança ou volta na música. */
export const SEEK_STEP = 5;
/** Esc duas vezes dentro deste tempo encerra a apresentação. */
export const STOP_CONFIRM_MS = 2000;

/**
 * O que a tecla faz. `typing` diz se o foco está num campo de texto: ali só
 * valem os atalhos com Ctrl e as teclas de função, para não roubar letras.
 */
export function resolveShortcut(e: KeyLike, typing = false): ShortcutAction | null {
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === "F1") return { kind: "help" };
  if (e.key === "F5") return { kind: "project" };
  if (mod && !e.altKey) {
    const k = e.key.toLowerCase();
    if (k === "f" || k === "k") return { kind: "search" };
    if (e.key === "+" || e.key === "=") return { kind: "textSize", delta: TEXT_STEP };
    if (e.key === "-" || e.key === "_") return { kind: "textSize", delta: -TEXT_STEP };
    if (/^[1-9]$/.test(e.key)) {
      const route = SECTION_KEYS[Number(e.key) - 1];
      return route ? { kind: "section", route } : null;
    }
    return null;
  }
  if (e.altKey && !mod && e.key === "ArrowLeft") return { kind: "back" };
  if (typing || mod || e.altKey) return null;

  switch (e.key) {
    case "ArrowRight":
    case "ArrowLeft":
      if (e.shiftKey) return { kind: "seek", seconds: e.key === "ArrowRight" ? SEEK_STEP : -SEEK_STEP };
      return { kind: e.key === "ArrowRight" ? "next" : "previous" };
    case "ArrowDown":
    case "PageDown":
      return { kind: "next" };
    case "ArrowUp":
    case "PageUp":
      return { kind: "previous" };
    case "Home":
      return { kind: "first" };
    case "End":
      return { kind: "last" };
    case " ":
      return { kind: "togglePlay" };
    case "b":
    case "B":
    case ".":
      return { kind: "blackout" };
    case "Escape":
      return { kind: "stop" };
    case "r":
    case "R":
      return { kind: "restart" };
    case "n":
    case "N":
      return { kind: "openNext" };
    case "v":
    case "V":
      return { kind: "mode", mode: "voice" };
    case "p":
    case "P":
      return { kind: "mode", mode: "playback" };
    case "l":
    case "L":
      return { kind: "mode", mode: "lyrics" };
    case "+":
    case "=":
      return { kind: "volume", delta: VOLUME_STEP };
    case "-":
    case "_":
      return { kind: "volume", delta: -VOLUME_STEP };
    case "/":
      return { kind: "search" };
    case "?":
      return { kind: "shortcuts" };
  }
  // Digitar um número em qualquer lugar já busca o hino; Enter toca.
  if (/^[0-9]$/.test(e.key)) return { kind: "search", initial: e.key };
  return null;
}

export interface ShortcutGroup {
  title: string;
  /** `fullOnly`: só no modo completo (o simples tem botões grandes para isso). */
  items: { keys: string[]; label: string; fullOnly?: boolean }[];
}

/** O que aparece na tela de atalhos (tecla ?). */
export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "Achar e começar um hino",
    items: [
      { keys: ["0–9"], label: "Digite o número do hino em qualquer lugar" },
      { keys: ["/"], label: "Ir para a busca (ou Ctrl+F)", fullOnly: true },
      { keys: ["↑", "↓"], label: "Escolher na lista da busca", fullOnly: true },
      { keys: ["Enter"], label: "Tocar o escolhido (com outro no ar, fica como Próximo)", fullOnly: true },
      { keys: ["V", "P", "L"], label: "Cantado, Playback ou Só letra, antes de projetar", fullOnly: true },
      { keys: ["F5"], label: "Projetar o hino do painel, ou trocar já pelo Próximo", fullOnly: true },
      { keys: ["N"], label: "Abrir o próximo do Culto de hoje", fullOnly: true },
    ],
  },
  {
    title: "Durante a apresentação",
    items: [
      { keys: ["→", "↓", "PgDn"], label: "Próximo slide (passador também funciona)" },
      { keys: ["←", "↑", "PgUp"], label: "Slide anterior" },
      { keys: ["Home", "End"], label: "Primeiro ou último slide" },
      { keys: ["Espaço"], label: "Tocar ou pausar a música (ou o vídeo no telão)" },
      { keys: ["B"], label: "Tela preta, até apertar de novo (ou ponto)" },
      { keys: ["Shift+←", "Shift+→"], label: `Voltar ou avançar ${SEEK_STEP} segundos na música` },
      { keys: ["+", "−"], label: "Volume" },
      { keys: ["Ctrl +", "Ctrl −"], label: "Letra do telão maior ou menor, na hora" },
      { keys: ["R"], label: "Recomeçar o hino do início" },
      { keys: ["Esc", "Esc"], label: "Encerrar, com a música baixando aos poucos (duas vezes, para não encerrar sem querer)" },
    ],
  },
  {
    title: "Andar pelo programa",
    items: [
      { keys: ["Tab"], label: "Próximo botão (Shift+Tab volta); Enter aperta o botão" },
      { keys: ["Ctrl+1 … 9"], label: "Seções da barra lateral, de Início a Coletâneas", fullOnly: true },
      { keys: ["Alt+←"], label: "Voltar à página anterior" },
      { keys: ["F11"], label: "Com o foco na tela de projeção: tela cheia. Os atalhos da apresentação valem lá também" },
      { keys: ["F1"], label: "Ajuda" },
      { keys: ["?"], label: "Esta lista de atalhos" },
    ],
  },
];
