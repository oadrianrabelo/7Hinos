import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Scene, Slide, Song } from "../types";

// O player usa um <audio> de verdade; aqui basta um que guarde o tempo.
const { show } = vi.hoisted(() => {
  class FakeAudio extends EventTarget {
    paused = true;
    currentTime = 0;
    volume = 1;
    duration = 0;
    preload = "";
    src = "";
    getAttribute() {
      return this.src || null;
    }
    removeAttribute() {
      this.src = "";
    }
    load() {}
    pause() {
      this.paused = true;
    }
    play() {
      this.paused = false;
      return Promise.resolve();
    }
  }
  globalThis.Audio = FakeAudio as unknown as typeof Audio;
  globalThis.requestAnimationFrame = (() => 0) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = () => {};
  return { show: vi.fn<(scene: Scene) => Promise<void>>(() => Promise.resolve()) };
});

vi.mock("../api", () => ({
  api: { show, songPlayed: () => Promise.resolve(), song: () => Promise.reject(new Error("sem catálogo")) },
  errorMessage: (e: unknown) => String(e),
}));
vi.mock("../media", () => ({ mediaSrc: (m: unknown) => (m ? "audio.mp3" : null), mp3Fallback: () => null }));
vi.mock("./outputs.svelte", () => ({ outputs: { ensureOpen: () => Promise.resolve(true) } }));
vi.mock("./toasts.svelte", () => ({ toasts: { error: () => {}, show: () => {} } }));
vi.mock("./video.svelte", () => ({ video: { state: null, after: null, stop: () => {} } }));

const { player } = await import("./player.svelte");

const slide = (text: string, timeMs: number | null): Slide => ({
  kind: "lyric",
  text,
  aux: null,
  image: null,
  imagePosition: 5,
  repeat: false,
  timeMs,
  instrumentalTimeMs: null,
});

const song = (withAudio: boolean): Song => ({
  id: 1,
  title: "Hino de teste",
  subtitle: "",
  cover: null,
  audio: withAudio ? { url: "https://exemplo/hino.mp3", path: null } : null,
  instrumental: null,
  durationMs: 30_000,
  slides: [slide("Título", 0), slide("Estrofe 1", 5_000), slide("Estrofe 2", 10_000), slide("Estrofe 3", 15_000)],
  custom: false,
});

const lastScene = () => show.mock.calls.at(-1)?.[0];

describe("tela preta do hino", () => {
  beforeEach(async () => {
    player.stop();
    show.mockClear();
    await player.present(song(true), "voice");
  });

  it("continua preta quando o áudio passa para a próxima estrofe", () => {
    player.toggleBlackout();
    expect(lastScene()).toEqual({ kind: "black" });

    player.seek(6); // o áudio chega na estrofe 1
    expect(player.index).toBe(1);
    expect(player.blackout).toBe(true);
    expect(lastScene()).toEqual({ kind: "black" });

    player.seek(11);
    expect(player.index).toBe(2);
    expect(lastScene()).toEqual({ kind: "black" });
  });

  it("continua preta quando a pessoa passa o slide pelas setas", () => {
    player.toggleBlackout();
    player.next();
    player.next();
    expect(player.index).toBe(2);
    expect(player.blackout).toBe(true);
    expect(lastScene()).toEqual({ kind: "black" });
  });

  it("ao desligar, mostra a estrofe em que a música está agora", () => {
    player.toggleBlackout();
    player.seek(11);
    player.toggleBlackout();
    expect(player.blackout).toBe(false);
    expect(lastScene()).toMatchObject({ kind: "slide", slide: { text: "Estrofe 2" } });
  });

  it("um hino novo começa com a tela acesa", async () => {
    player.toggleBlackout();
    await player.present({ ...song(false), id: 2 }, "lyrics");
    expect(player.blackout).toBe(false);
    expect(lastScene()).toMatchObject({ kind: "slide", slide: { text: "Título" } });
  });
});

describe("encerrar e recomeçar", () => {
  beforeEach(async () => {
    vi.useRealTimers();
    player.stop();
    show.mockClear();
    await player.present(song(true), "voice");
  });

  it("encerrar com Esc baixa o som aos poucos antes de parar", async () => {
    vi.useFakeTimers();
    player.setVolume(0.8);
    const done = player.fadeOut(600);
    vi.advanceTimersByTime(300);
    expect(player.live).toBe(true);
    vi.advanceTimersByTime(400);
    await done;
    expect(player.live).toBe(false);
    expect(lastScene()).toEqual({ kind: "idle" });
    // O volume escolhido volta para o próximo hino.
    expect(player.volume).toBe(0.8);
    vi.useRealTimers();
  });

  it("começar outro hino durante a descida cancela a descida", async () => {
    vi.useFakeTimers();
    void player.fadeOut(600);
    vi.advanceTimersByTime(200);
    await player.present({ ...song(true), id: 3 }, "voice");
    vi.advanceTimersByTime(1000);
    expect(player.live).toBe(true);
    vi.useRealTimers();
  });

  it("R volta ao começo do hino", () => {
    player.seek(11);
    expect(player.index).toBe(2);
    player.restart();
    expect(player.index).toBe(0);
    expect(lastScene()).toMatchObject({ kind: "slide", slide: { text: "Título" } });
  });
});
