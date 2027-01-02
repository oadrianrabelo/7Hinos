// Ações de alto nível compartilhadas pelas páginas, para que cada modo de
// interface decida o que "escolher uma música" significa.

import { bible } from "./state/bible.svelte";
import { decks } from "./state/decks.svelte";
import { draw } from "./state/draw.svelte";
import { live } from "./state/live.svelte";
import { nav } from "./state/nav.svelte";
import { toasts } from "./state/toasts.svelte";
import { outputs } from "./state/outputs.svelte";
import { player } from "./state/player.svelte";
import { screen } from "./state/screen.svelte";
import { settings } from "./state/settings.svelte";
import { setlist } from "./state/setlist.svelte";
import { video } from "./state/video.svelte";
import type { SetItem, SongSummary, VideoItem } from "./types";
import { resolveVideo } from "./videoTags";
import { nextAfter } from "./setlist";
import { nextTextScale } from "./shortcuts";

/** Modo simples abre a página da música; o completo carrega no painel. */
export function selectSong(song: Pick<SongSummary, "id">) {
  if (settings.current.mode === "simple") nav.push({ name: "song", id: song.id });
  else void player.open(song.id);
}

/**
 * Toca direto com voz (duplo clique / Enter no modo completo). Durante uma
 * apresentação o primeiro duplo clique põe na fila, para um clique sem
 * querer não interromper o culto; o segundo, na mesma música, troca já.
 */
export async function playSong(song: Pick<SongSummary, "id">) {
  if (settings.current.mode === "simple") return selectSong(song);
  if (player.live) {
    if (player.queued?.id === song.id) return player.startQueued();
    const queued = await player.open(song.id);
    if (queued && player.queued?.id === song.id)
      toasts.show(`“${queued.title}” é o próximo. Enter ou clique duplo de novo (ou F5) trocam já.`, "info", {
        label: "Começar já",
        run: () => void player.startQueued(),
      });
    return;
  }
  const loaded = await player.open(song.id);
  if (loaded) await player.start(loaded.audio ? "voice" : "lyrics");
}

/** Há algo no telão que dá para encerrar (hino, Bíblia, aviso, vídeo…)? */
export function hasLive() {
  return live.source !== null || video.state !== null;
}

/** Encerra o que está no telão e volta à tela de espera (Esc duas vezes). */
export function endLive() {
  switch (live.source) {
    case "song":
      // A música baixa aos poucos, em vez de cortar no meio de uma frase.
      void player.fadeOut();
      break;
    case "bible":
      bible.stop();
      break;
    case "deck":
      decks.stop();
      break;
    case "text":
    case "clock":
      screen.rest();
      break;
    case "draw":
      draw.rest();
      break;
  }
  // Um vídeo no telão também sai (e o que esperava por ele não começa).
  if (video.state) {
    video.after = null;
    video.stop();
  }
}

/** Letra maior ou menor no telão, na hora (Ctrl + / Ctrl −). */
export async function nudgeTextScale(delta: number) {
  const current = settings.current.slide.textScale;
  const next = nextTextScale(current, delta);
  if (next === current) {
    toasts.show(`A letra já está no ${delta > 0 ? "máximo" : "mínimo"} (${Math.round(current * 100)}%).`, "info", undefined, 1800);
    return;
  }
  await settings.saveSlide({ textScale: next });
  toasts.show(`Letra do telão: ${Math.round(next * 100)}%`, "info", undefined, 1800);
}

/** O próximo do culto: depois do que foi aberto pela programação; sem isso, depois do hino do painel. */
export function nextUp(): SetItem | null {
  return setlist.next ?? (player.song ? nextAfter(setlist.items, { kind: "song", id: player.song.id, title: "" }) : null);
}

/** Começa agora, mesmo com outra música no ar (duplo clique na programação). */
export async function playNow(item: SetItem) {
  if (item.kind !== "song" || settings.current.mode === "simple") return openSetItem(item);
  setlist.mark(item);
  if (player.live) {
    if (player.song?.id === item.id) return;
    if (player.queued?.id !== item.id) await player.open(item.id);
    return player.startQueued();
  }
  const loaded = await player.open(item.id);
  if (loaded) await player.start(loaded.audio ? "voice" : "lyrics");
}

/**
 * Exibe um vídeo nas telas indicadas (ou em todas as abertas). Sem nenhuma
 * aberta, abre no projetor/TV; com uma tela só, abre numa janela.
 */
export async function playVideo(item: VideoItem, targets: string[] = []) {
  if (!outputs.isProjecting && !(await outputs.ensureOpen())) await outputs.open(null);
  const open = outputs.outputs.map((o) => o.label);
  // Telões primeiro: o primeiro alvo é o que toca o som.
  const chosen = outputs.forVideo.map((o) => o.label).filter((l) => targets.includes(l) && open.includes(l));
  video.play(item, chosen.length ? chosen : outputs.forVideo.map((o) => o.label));
}

/** Abre um item da programação do culto. */
export async function openSetItem(item: SetItem) {
  setlist.mark(item);
  if (item.kind === "part") return setlist.startPart(item);
  if (item.kind === "song") return selectSong({ id: item.id });
  if (item.kind === "deck") return openDeck(item.id);
  return playVideo(resolveVideo(item, settings.current.videos));
}

/** Abre uma apresentação na página Apresentações (a primeira página vai já para o telão). */
export async function openDeck(id: string) {
  if (!decks.list.length) await decks.load();
  const deck = decks.list.find((d) => d.id === id);
  if (!deck) return toasts.error("Essa apresentação não existe mais. Importe de novo em Apresentações.");
  decks.open(deck);
  nav.push({ name: "decks" });
  decks.show(0);
}
