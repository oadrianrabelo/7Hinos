import { describe, expect, it } from "vitest";
import { ClickFilter } from "./clickGuard";

describe("ClickFilter", () => {
  it("ignora o eco do mouse com defeito no mesmo botão", () => {
    const f = new ClickFilter(450);
    const button = {};
    expect(f.swallow(button, 1000)).toBe(false);
    expect(f.swallow(button, 1060)).toBe(true);
  });

  it("deixa passar cliques com tempo entre eles", () => {
    const f = new ClickFilter(450);
    const button = {};
    expect(f.swallow(button, 1000)).toBe(false);
    expect(f.swallow(button, 1600)).toBe(false);
  });

  it("deixa passar um clique logo em seguida em outro botão", () => {
    const f = new ClickFilter(450);
    expect(f.swallow({}, 1000)).toBe(false);
    expect(f.swallow({}, 1050)).toBe(false);
  });

  it("um terceiro clique colado no eco também é eco", () => {
    const f = new ClickFilter(450);
    const button = {};
    f.swallow(button, 1000);
    f.swallow(button, 1300);
    expect(f.swallow(button, 1700)).toBe(true);
    expect(f.swallow(button, 2300)).toBe(false);
  });
});
