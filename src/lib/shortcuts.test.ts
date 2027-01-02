import { describe, expect, it } from "vitest";
import { SECTION_KEYS, SHORTCUT_GROUPS, STAGE_KINDS, nextTextScale, resolveShortcut } from "./shortcuts";

describe("resolveShortcut", () => {
  it("passa os slides com setas e com o passador", () => {
    for (const key of ["ArrowRight", "ArrowDown", "PageDown"]) expect(resolveShortcut({ key })).toEqual({ kind: "next" });
    for (const key of ["ArrowLeft", "ArrowUp", "PageUp"]) expect(resolveShortcut({ key })).toEqual({ kind: "previous" });
    expect(resolveShortcut({ key: "Home" })).toEqual({ kind: "first" });
    expect(resolveShortcut({ key: "End" })).toEqual({ kind: "last" });
  });

  it("tela preta com B, b ou ponto", () => {
    for (const key of ["b", "B", "."]) expect(resolveShortcut({ key })).toEqual({ kind: "blackout" });
  });

  it("Shift + seta anda na música em vez de trocar o slide", () => {
    expect(resolveShortcut({ key: "ArrowRight", shiftKey: true })).toEqual({ kind: "seek", seconds: 5 });
    expect(resolveShortcut({ key: "ArrowLeft", shiftKey: true })).toEqual({ kind: "seek", seconds: -5 });
  });

  it("um número começa a busca com ele", () => {
    expect(resolveShortcut({ key: "4" })).toEqual({ kind: "search", initial: "4" });
  });

  it("não rouba letras de quem está digitando", () => {
    for (const key of ["b", " ", "ArrowRight", "4", "Escape", "n", "?"]) expect(resolveShortcut({ key }, true)).toBeNull();
  });

  it("Ctrl e as teclas de função valem mesmo digitando", () => {
    expect(resolveShortcut({ key: "f", ctrlKey: true }, true)).toEqual({ kind: "search" });
    expect(resolveShortcut({ key: "F1" }, true)).toEqual({ kind: "help" });
    expect(resolveShortcut({ key: "F5" }, true)).toEqual({ kind: "project" });
  });

  it("Ctrl + número abre as seções da barra lateral", () => {
    expect(resolveShortcut({ key: "1", ctrlKey: true })).toEqual({ kind: "section", route: "home" });
    expect(resolveShortcut({ key: "2", ctrlKey: true })).toEqual({ kind: "section", route: "setlist" });
    expect(resolveShortcut({ key: "9", ctrlKey: true })).toEqual({ kind: "section", route: SECTION_KEYS[8] });
  });

  it("Ctrl + e Ctrl − mudam a letra do telão; R recomeça", () => {
    expect(resolveShortcut({ key: "=", ctrlKey: true })).toMatchObject({ kind: "textSize", delta: 0.05 });
    expect(resolveShortcut({ key: "-", ctrlKey: true })).toMatchObject({ kind: "textSize", delta: -0.05 });
    expect(resolveShortcut({ key: "r" })).toEqual({ kind: "restart" });
  });

  it("não reage a outras combinações com Ctrl ou Alt", () => {
    expect(resolveShortcut({ key: "b", ctrlKey: true })).toBeNull();
    expect(resolveShortcut({ key: "b", altKey: true })).toBeNull();
    expect(resolveShortcut({ key: "ArrowLeft", altKey: true })).toEqual({ kind: "back" });
  });

  it("volume com + e −, com ou sem Shift", () => {
    expect(resolveShortcut({ key: "+" })).toMatchObject({ kind: "volume", delta: 0.1 });
    expect(resolveShortcut({ key: "=" })).toMatchObject({ kind: "volume", delta: 0.1 });
    expect(resolveShortcut({ key: "-" })).toMatchObject({ kind: "volume", delta: -0.1 });
  });

  it("a lista de atalhos não tem linhas vazias", () => {
    for (const group of SHORTCUT_GROUPS) {
      expect(group.items.length).toBeGreaterThan(0);
      for (const item of group.items) {
        expect(item.keys.length).toBeGreaterThan(0);
        expect(item.label.trim()).not.toBe("");
      }
    }
  });
});

describe("teclas na tela de projeção", () => {
  it("repassa só o que é da apresentação", () => {
    const forwarded = (key: string) => {
      const action = resolveShortcut({ key });
      return !!action && STAGE_KINDS.has(action.kind);
    };
    expect(forwarded("ArrowRight")).toBe(true);
    expect(forwarded("b")).toBe(true);
    expect(forwarded("Escape")).toBe(true);
    // Números e a busca ficam só na janela de controle.
    expect(forwarded("4")).toBe(false);
    expect(forwarded("/")).toBe(false);
  });
});

describe("nextTextScale", () => {
  it("anda de 5 em 5% sem sair da faixa dos Ajustes", () => {
    expect(nextTextScale(1, 0.05)).toBe(1.05);
    expect(nextTextScale(1.15, -0.05)).toBe(1.1);
    expect(nextTextScale(1.6, 0.05)).toBe(1.6);
    expect(nextTextScale(0.6, -0.05)).toBe(0.6);
  });
});
