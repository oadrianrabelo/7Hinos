<!-- Janela de controle: carrega o estado, aplica tema/escala e escolhe o modo. -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { Sparkles } from "@lucide/svelte";
  import DownloadsStrip from "../components/DownloadsStrip.svelte";
  import Toasts from "../components/Toasts.svelte";
  import FullShell from "../shell/FullShell.svelte";
  import SimpleShell from "../shell/SimpleShell.svelte";
  import Onboarding from "./Onboarding.svelte";
  import Tour from "../components/Tour.svelte";
  import { catalog } from "../lib/state/catalog.svelte";
  import { downloads } from "../lib/state/downloads.svelte";
  import { nav } from "../lib/state/nav.svelte";
  import { outputs } from "../lib/state/outputs.svelte";
  import { live } from "../lib/state/live.svelte";
  import { player } from "../lib/state/player.svelte";
  import { settings } from "../lib/state/settings.svelte";
  import { stage } from "../lib/state/stage.svelte";
  import { updater } from "../lib/state/updater.svelte";
  import { remote } from "../lib/state/remote.svelte";
  import { video } from "../lib/state/video.svelte";
  import { toasts } from "../lib/state/toasts.svelte";
  import { tour } from "../lib/state/tour.svelte";
  import { roster } from "../lib/state/roster.svelte";
  import { api, on } from "../lib/api";
  import ShortcutsDialog from "../components/ShortcutsDialog.svelte";
  import { endLive, hasLive, nextUp, nudgeTextScale, openSetItem } from "../lib/actions";
  import { clickGuardEnabled, installClickGuard } from "../lib/clickGuard";
  import { resolveShortcut, STAGE_KINDS, STOP_CONFIRM_MS, type ShortcutAction } from "../lib/shortcuts";
  import { keyboard } from "../lib/state/keyboard.svelte";
  import { searchSelection } from "../lib/state/search.svelte";
  import { setlist } from "../lib/state/setlist.svelte";
  import type { Route } from "../lib/state/nav.svelte";

  let ready = $state(false);
  let full = $state<FullShell>();

  onMount(async () => {
    await Promise.all([settings.init(), catalog.init(), outputs.init(), video.init(), downloads.init(), roster.init()]);
    await stage.init();
    await remote.init();
    ready = true;
    // O perfil de telas padrão abre sozinho, se nenhuma tela estiver aberta.
    const preferred = settings.current.screenProfiles.find((p) => p.id === settings.current.defaultProfile);
    if (preferred && settings.current.onboarded && !outputs.outputs.length) void outputs.applyProfile(preferred);
    if (settings.current.autoUpdateApp) setTimeout(() => updater.checkInBackground(), 5000);
    void announceUpdate();
  });

  /** Depois de uma atualização, avisa uma vez e leva às Novidades. */
  async function announceUpdate() {
    const KEY = "7hinos.lastVersion";
    try {
      const version = await api.appVersion();
      const before = localStorage.getItem(KEY);
      localStorage.setItem(KEY, version);
      if (before && before !== version && settings.current.onboarded) {
        toasts.show(`O 7Hinos foi atualizado para a versão ${version}.`, "success", { label: "Ver novidades", run: () => nav.push({ name: "news" }) }, 12_000);
      }
    } catch {
      // Sem armazenamento ou sem versão: só não avisa.
    }
  }

  // Modo leve: sem animações nem efeitos na janela de controle. Sozinho em
  // computador fraco (até 4 GB ou 2 núcleos).
  let weak = $state(false);
  void api.systemMachine().then((m) => (weak = m.weak)).catch(() => {});
  $effect(() => {
    const mode = settings.value?.lowPower ?? "auto";
    document.documentElement.classList.toggle("low-power", mode === "on" || (mode === "auto" && weak));
  });

  // Tema e tamanho do texto valem para a janela inteira.
  $effect(() => {
    const s = settings.value;
    if (!s) return;
    const root = document.documentElement;
    root.dataset.theme = s.theme;
    // O modo simples é um pouco maior, mas também acompanha o ajuste (antes
    // ficava no mínimo em 115%, grande demais em monitor pequeno).
    const scale = s.mode === "simple" ? s.uiScale * 1.15 : s.uiScale;
    root.style.setProperty("--scale", String(scale));
  });

  // Ao trocar de modo, recomeça do início para não cair numa tela que o
  // outro modo não tem.
  let lastMode: string | undefined;
  $effect(() => {
    const mode = settings.value?.mode;
    if (lastMode && mode !== lastMode) nav.reset({ name: "home" });
    lastMode = mode;
  });

  const needsOnboarding = $derived(ready && (!settings.current.onboarded || !catalog.installed));

  // Depois da primeira configuração, oferece o passeio (uma vez só).
  $effect(() => {
    if (ready && !needsOnboarding) tour.maybeOffer();
  });

  // Quando o hino acaba, o próximo hino do Culto de hoje já fica como
  // Próximo no painel: F5 (ou "Já") começa. Nada é projetado sozinho.
  $effect(() => {
    if (!player.ended || !player.live) return;
    untrack(() => {
      if (player.queued || settings.current.mode === "simple") return;
      const item = nextUp();
      if (item?.kind !== "song") return;
      setlist.mark(item);
      void player.open(item.id).then((song) => {
        if (song && player.queued?.id === song.id) toasts.show(`“${song.title}” está pronto. Aperte F5 para começar.`, "info", undefined, 6000);
      });
    });
  });

  // Mouse com defeito (clique duplo sozinho): a proteção vale se ligada nos Ajustes.
  onMount(() => installClickGuard(window, clickGuardEnabled));

  const isTyping = (target: HTMLElement) =>
    !!target.closest?.("input, textarea, select, [contenteditable='true']") && !(target as HTMLInputElement).type?.match(/range|checkbox|radio/);

  // Teclas que não repetem ao segurar (só as setas repetem).
  const ONCE = new Set(["togglePlay", "blackout", "stop", "project", "openNext", "shortcuts", "help", "mode"]);

  let swallowSpaceUp = false;

  /**
   * Atalhos da janela de controle (ver lib/shortcuts.ts). Compatíveis com
   * passadores de slide (PageUp/PageDown, B e ponto). Letras e números são
   * ignorados enquanto se digita.
   */
  function onKey(e: KeyboardEvent) {
    if (!ready || needsOnboarding) return;
    const action = resolveShortcut(e, isTyping(e.target as HTMLElement));
    if (!action) return;
    if (e.repeat && ONCE.has(action.kind)) {
      e.preventDefault();
      return;
    }
    if (!handle(action)) return;
    e.preventDefault();
    // Espaço num botão em foco tocaria/pausaria e ainda apertaria o botão.
    if (e.key === " ") swallowSpaceUp = true;
  }

  /** Passa pelo "Esc de novo" e pela lista de atalhos aberta antes de executar. */
  function handle(action: ShortcutAction): boolean {
    // A lista de atalhos aberta cuida das próprias teclas.
    if (keyboard.helpOpen && action.kind !== "shortcuts") return false;
    if (action.kind !== "stop") keyboard.cancelStop();
    return run(action);
  }

  // Teclas apertadas com o foco numa tela de projeção (ver Output.svelte).
  onMount(() => {
    const stop = on("output://key", (key) => {
      if (!ready || needsOnboarding) return;
      const action = resolveShortcut(key);
      if (action && STAGE_KINDS.has(action.kind)) handle(action);
    }).catch(() => null);
    return () => void stop.then((unlisten) => unlisten?.());
  });

  function onKeyUp(e: KeyboardEvent) {
    if (e.key === " " && swallowSpaceUp) {
      swallowSpaceUp = false;
      e.preventDefault();
    }
  }

  /** Executa o atalho; `false` deixa a tecla seguir seu caminho normal. */
  function run(action: ShortcutAction): boolean {
    const simple = settings.current.mode === "simple";
    // Quem está no telão recebe os atalhos; sem ninguém, o hino do painel.
    const presenter = live.current ?? (player.song ? player : null);
    switch (action.kind) {
      case "help":
        if (nav.current.name !== "help") {
          if (simple) nav.push({ name: "help" });
          else nav.reset({ name: "help" });
        }
        return true;
      case "shortcuts":
        keyboard.helpOpen = !keyboard.helpOpen;
        return true;
      case "search":
        if (simple) {
          // No modo simples a busca fica no início; com um hino no ar, não sai da apresentação.
          if (player.live) return false;
          searchSelection.draft = action.initial ?? "";
          if (nav.current.name !== "home") nav.reset({ name: "home" });
          return true;
        }
        full?.focusSearch(action.initial);
        return true;
      case "section":
        if (simple) return false;
        nav.reset({ name: action.route } as Route);
        return true;
      case "back":
        if (!nav.canGoBack) return false;
        nav.back();
        return true;
      case "next":
        if (!presenter) return false;
        void presenter.next();
        return true;
      case "previous":
        if (!presenter) return false;
        void presenter.previous();
        return true;
      case "first":
        if (!presenter?.first) return false;
        presenter.first();
        return true;
      case "last":
        if (!presenter?.last) return false;
        presenter.last();
        return true;
      case "togglePlay":
        // Um vídeo no telão fica por cima de tudo: o Espaço é dele.
        if (video.state) {
          video.toggle();
          return true;
        }
        if (!presenter?.togglePlay) return false;
        presenter.togglePlay();
        return true;
      case "blackout":
        if (!presenter) return false;
        presenter.toggleBlackout();
        return true;
      case "stop":
        if (!hasLive()) return false;
        if (!keyboard.confirmStop()) {
          toasts.show("Aperte Esc de novo para encerrar.", "info", undefined, STOP_CONFIRM_MS);
          return true;
        }
        endLive();
        if (simple && nav.current.name === "live") nav.back();
        return true;
      case "project":
        if (simple) return false;
        if (player.queued) void player.startQueued();
        else if (player.song && !player.live) {
          if (video.state) {
            video.after = null;
            video.stop();
          }
          void player.start(player.choice);
        } else return false;
        return true;
      case "openNext": {
        // Igual ao botão "Próximo do culto" do painel (que some com um hino na fila).
        if (simple || player.queued) return false;
        const item = nextUp();
        if (!item) return false;
        void openSetItem(item);
        return true;
      }
      case "mode":
        if (simple || player.live || !player.song) return false;
        player.choose(action.mode);
        return true;
      case "seek":
        if (live.source !== "song" || !player.hasAudio) return false;
        player.seekBy(action.seconds);
        return true;
      case "volume":
        if (!player.live || !player.hasAudio) return false;
        player.setVolume(Math.round((player.volume + action.delta) * 100) / 100);
        return true;
      case "textSize":
        void nudgeTextScale(action.delta);
        return true;
      case "restart":
        if (live.source !== "song") return false;
        player.restart();
        return true;
    }
  }
</script>

<svelte:window onkeydown={onKey} onkeyup={onKeyUp} />


{#if !ready}
  <div class="splash" data-tauri-drag-region></div>
{:else if needsOnboarding}
  <Onboarding />
{:else if settings.current.mode === "simple"}
  <SimpleShell />
{:else}
  <FullShell bind:this={full} />
{/if}

{#if updater.ready}
  <div class="update card">
    <Sparkles size={18} />
    <span>A versão {updater.ready.version} está pronta.</span>
    <button class="btn btn-primary" onclick={() => updater.installAndRestart()} disabled={updater.installing}>Reiniciar agora</button>
    <button class="btn btn-plain" onclick={() => (updater.ready = null)}>Depois</button>
  </div>
{/if}

<DownloadsStrip />
<Toasts />
{#if ready && !needsOnboarding}<Tour /><ShortcutsDialog />{/if}

<style>
  .splash {
    height: 100%;
  }

  .update {
    position: fixed;
    left: 1rem;
    bottom: 1rem;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.6rem 0.6rem 0.6rem 0.9rem;
    box-shadow: var(--shadow-l);
    z-index: 90;
  }

  .update :global(svg) {
    color: var(--accent);
  }
</style>
