<script lang="ts">
  import { CircleHelp, ClipboardCopy, Compass, FileText, FolderOpen, FolderPlus, HardDrive, LayoutGrid, LoaderCircle, MousePointerClick, RefreshCw, Sparkles, Trash2, X } from "@lucide/svelte";
  import { nav } from "../lib/state/nav.svelte";
  import { ask } from "@tauri-apps/plugin-dialog";
  import DownloadButton from "../components/DownloadButton.svelte";
  import FontPicker from "../components/FontPicker.svelte";
  import RemotePanel from "../components/RemotePanel.svelte";
  import PageHeader from "../components/PageHeader.svelte";
  import ResetButton from "../components/ResetButton.svelte";
  import { SLIDE_DEFAULTS, UI_DEFAULTS } from "../lib/defaults";
  import TransferPanel from "../components/TransferPanel.svelte";
  import BackupPanel from "../components/BackupPanel.svelte";
  import HealthPanel from "../components/HealthPanel.svelte";
  import SlideView from "../components/SlideView.svelte";
  import { api } from "../lib/api";

  async function resetAll() {
    const ok = await ask(
      "Apaga os hinos baixados ou importados, as músicas guardadas, a Bíblia, as músicas da igreja, os avisos, o culto montado e todos os ajustes. O 7Hinos reinicia como se fosse a primeira vez.\n\nSe quiser guardar algo, faça antes uma “Cópia de segurança” ou gere um pacote em “Levar para outro computador”.",
      { title: "Apagar tudo e começar de novo?", kind: "warning", okLabel: "Apagar tudo", cancelLabel: "Cancelar" },
    );
    if (!ok) return;
    try {
      await api.resetAll();
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }
  import { errorMessage } from "../lib/api";
  import { formatBytes, formatWhen } from "../lib/format";
  import { catalog } from "../lib/state/catalog.svelte";
  import { settings } from "../lib/state/settings.svelte";
  import { toasts } from "../lib/state/toasts.svelte";
  import { tour } from "../lib/state/tour.svelte";
  import { updater } from "../lib/state/updater.svelte";
  import type { Lang, Slide, Theme, UiMode } from "../lib/types";

  const s = $derived(settings.current);

  let version = $state("");
  let usage = $state<number | null>(null);
  $effect(() => {
    void api.appVersion().then((v) => (version = v));
    void api.mediaUsage().then((u) => (usage = u));
  });

  const sample: Slide = {
    kind: "lyric",
    text: "Castelo forte é nosso Deus,\nespada e bom escudo",
    aux: null,
    image: null,
    imagePosition: 5,
    repeat: false,
    timeMs: null,
    instrumentalTimeMs: null,
  };

  const modes: { value: UiMode; title: string; detail: string; icon: typeof LayoutGrid }[] = [
    { value: "simple", title: "Simples", detail: "Botões grandes e só o essencial. Ideal para quem tem pouca prática com computador.", icon: MousePointerClick },
    { value: "full", title: "Completo", detail: "Biblioteca, painel de projeção ao lado e atalhos de teclado.", icon: LayoutGrid },
  ];
  const themes: [Theme, string][] = [["system", "Automático"], ["light", "Claro"], ["dark", "Escuro"]];
  // Tamanho da interface: de 60% (monitor pequeno, resolução baixa) a 160%.
  const UI_MIN = 0.6;
  const UI_MAX = 1.6;
  const sizes: [number, string][] = [[0.8, "Pequeno"], [1, "Normal"], [1.2, "Grande"], [1.4, "Muito grande"]];
  const setUiScale = (value: number) => settings.save({ uiScale: Math.min(UI_MAX, Math.max(UI_MIN, Math.round(value * 100) / 100)) });
  const transitions: [number, string][] = [[0, "Nenhuma"], [450, "Suave"], [900, "Lenta"]];
  const langs: [Lang, string][] = [["pt", "Português"], ["es", "Español"]];

  let checking = $state(false);
  async function checkCatalog() {
    checking = true;
    const before = catalog.status?.version;
    const ok = await catalog.sync(false);
    checking = false;
    if (!ok) toasts.error(catalog.error ?? "Não foi possível verificar.");
    else if (catalog.status?.version === before) toasts.show("Os hinos já estão na versão mais recente.", "success");
  }

  let importing = $state(false);
  async function importLocal() {
    const installs = await catalog.detectLocal();
    const path = installs[0]?.root ?? (await catalog.pickLocal());
    if (!path) return;
    importing = true;
    const ok = await catalog.importLocal(path);
    importing = false;
    if (ok) {
      await settings.refresh();
      toasts.show("Hinos importados do LouvorJA. Tudo funciona sem internet.", "success");
    } else {
      toasts.error(catalog.error ?? "Não foi possível importar.");
    }
  }

  async function addFolder() {
    const path = await catalog.pickLocal();
    if (path && !s.localSources.includes(path)) await settings.save({ localSources: [...s.localSources, path] });
  }

  function removeFolder(path: string) {
    return settings.save({ localSources: s.localSources.filter((p) => p !== path) });
  }

  async function copyDiagnostics() {
    try {
      const d = await api.diagnostics();
      const text = [
        `7Hinos ${d.version} (${d.os} ${d.arch})`,
        `Acervo: ${d.catalog.installed ? `versão ${d.catalog.version}, ${d.catalog.songs} músicas` : "não instalado"}`,
        `Publicado no LouvorJA: ${d.catalog.available ?? "desconhecido"}`,
        `Última verificação: ${d.catalog.lastCheck ? formatWhen(d.catalog.lastCheck) : "nunca"}`,
        `Último erro: ${d.catalog.lastError ?? "nenhum"}`,
        `Pastas locais: ${d.localSources.length ? d.localSources.join("; ") : "nenhuma"}`,
        `Telas de projeção abertas: ${d.outputs}`,
        `Registros: ${d.logDir ?? "?"}`,
      ].join("\n");
      await navigator.clipboard.writeText(text);
      toasts.show("Diagnóstico copiado. Cole numa mensagem para pedir ajuda.", "success");
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }

  async function openLogs() {
    await api.openLogs().catch((e) => toasts.error(errorMessage(e)));
  }

  async function clearMedia() {
    await api.clearMedia();
    usage = await api.mediaUsage();
    toasts.show("Arquivos baixados apagados.", "success");
  }
</script>

<PageHeader narrow title="Ajustes" />

<div class="settings">
  <section>
    <h2>Modo de uso</h2>
    <div class="modes">
      {#each modes as m (m.value)}
        <button class="mode card" class:selected={s.mode === m.value} aria-pressed={s.mode === m.value} onclick={() => settings.save({ mode: m.value })}>
          <m.icon size={26} />
          <span class="mode-title">{m.title}</span>
          <span class="muted">{m.detail}</span>
        </button>
      {/each}
    </div>
  </section>

  <section>
    <div class="section-head">
      <h2>Aparência</h2>
      <ResetButton current={s} defaults={UI_DEFAULTS} onreset={() => settings.save({ ...UI_DEFAULTS })} />
    </div>
    <div class="group">
      <div class="row">
        <span class="grow">Tema</span>
        <div class="segmented">
          {#each themes as [value, label] (value)}
            <button aria-pressed={s.theme === value} onclick={() => settings.save({ theme: value })}>{label}</button>
          {/each}
        </div>
      </div>
      <div class="row">
        <span class="grow">
          Tamanho do texto e dos botões
          <span class="muted block">Em monitor pequeno ou de resolução baixa, diminua até tudo caber. Só muda esta janela, não o telão.</span>
        </span>
        <div class="segmented">
          {#each sizes as [value, label] (value)}
            <button aria-pressed={Math.abs(s.uiScale - value) < 0.01} onclick={() => setUiScale(value)}>{label}</button>
          {/each}
        </div>
      </div>
      <div class="row">
        <span class="grow">Ajuste fino: {Math.round(s.uiScale * 100)}%</span>
        <button class="btn btn-icon" aria-label="Diminuir a interface" title="Diminuir" disabled={s.uiScale <= UI_MIN} onclick={() => setUiScale(s.uiScale - 0.05)}>−</button>
        <input
          type="range"
          min={UI_MIN}
          max={UI_MAX}
          step="0.05"
          value={s.uiScale}
          style:--progress="{((s.uiScale - UI_MIN) / (UI_MAX - UI_MIN)) * 100}%"
          onchange={(e) => setUiScale(Number(e.currentTarget.value))}
          aria-label="Tamanho da interface"
        />
        <button class="btn btn-icon" aria-label="Aumentar a interface" title="Aumentar" disabled={s.uiScale >= UI_MAX} onclick={() => setUiScale(s.uiScale + 0.05)}>+</button>
      </div>
    </div>
  </section>

  <section>
    <div class="section-head">
      <h2>Slides</h2>
      <ResetButton current={s.slide} defaults={SLIDE_DEFAULTS} onreset={() => settings.saveSlide({ ...SLIDE_DEFAULTS })} />
    </div>
    <div class="slides">
      <div class="preview"><SlideView slide={sample} style={s.slide} /></div>
      <div class="group">
        <div class="row">
          <span class="grow">Letras maiúsculas</span>
          <input type="checkbox" class="switch" checked={s.slide.uppercase} onchange={(e) => settings.saveSlide({ uppercase: e.currentTarget.checked })} />
        </div>
        <div class="row">
          <span class="grow">Imagens de fundo</span>
          <input type="checkbox" class="switch" checked={s.slide.showImages} onchange={(e) => settings.saveSlide({ showImages: e.currentTarget.checked })} />
        </div>
        <div class="row">
          <span class="grow">Tamanho da letra</span>
          <input
            type="range"
            min="0.6"
            max="1.6"
            step="0.05"
            value={s.slide.textScale}
            style:--progress="{((s.slide.textScale - 0.6) / 1) * 100}%"
            onchange={(e) => settings.saveSlide({ textScale: Number(e.currentTarget.value) })}
            aria-label="Tamanho da letra"
          />
        </div>
        <label class="row">
          <span class="grow">
            Animações na projeção
            <span class="muted hint-line">Transições, sorteio, cronômetro e recado. Desligue se o computador for muito fraco.</span>
          </span>
          <input type="checkbox" class="switch" checked={s.slide.animations !== false} onchange={(e) => settings.saveSlide({ animations: e.currentTarget.checked })} />
        </label>
        <div class="row">
          <span class="grow">Transição</span>
          <div class="segmented">
            {#each transitions as [value, label] (value)}
              <button aria-pressed={s.slide.transitionMs === value} disabled={s.slide.animations === false} onclick={() => settings.saveSlide({ transitionMs: value })}>{label}</button>
            {/each}
          </div>
        </div>
      </div>
    </div>
    <div class="group">
      <div class="row font-row">
        <span class="grow">Letra dos hinos</span>
        <FontPicker label="Letra dos hinos" value={s.slide.font} onchange={(font) => settings.saveSlide({ font })} />
      </div>
      <div class="row font-row">
        <span class="grow">
          Letra da Bíblia
          <span class="muted hint-line">Versículos costumam ficar melhores numa fonte com serifa.</span>
        </span>
        <span class="bible-font">
          <FontPicker
            label="Letra da Bíblia"
            value={s.slide.bibleFont || s.slide.font}
            onchange={(bibleFont) => settings.saveSlide({ bibleFont })}
            sample="No princípio era o Verbo"
          />
          {#if s.slide.bibleFont}
            <button class="link" onclick={() => settings.saveSlide({ bibleFont: "" })}>Usar a mesma dos hinos</button>
          {/if}
        </span>
      </div>
    </div>
  </section>

  <section>
    <h2>Hinos</h2>
    <div class="group">
      <div class="row">
        <span class="grow">Idioma dos hinos</span>
        <div class="segmented">
          {#each langs as [value, label] (value)}
            <button aria-pressed={s.language === value} onclick={() => settings.save({ language: value })}>{label}</button>
          {/each}
        </div>
      </div>
      <div class="row">
        <span class="grow">
          Acervo do LouvorJA
          <span class="muted block">
            {catalog.status?.songs.toLocaleString("pt-BR")} músicas · versão {catalog.status?.version ?? "—"}
            {#if catalog.status?.lastCheck}· conferido {formatWhen(catalog.status.lastCheck)}{/if}
          </span>
          {#if catalog.status?.lastError}
            <span class="warn block">Sem contato com o LouvorJA agora — tentando de novo sozinho.</span>
          {/if}
        </span>
        <button class="btn" onclick={checkCatalog} disabled={checking}>
          {#if checking}<LoaderCircle size={15} class="spin" /> Verificando…{:else}<RefreshCw size={15} /> Procurar novidades{/if}
        </button>
      </div>
      <div class="row">
        <span class="grow">
          Importar do LouvorJA instalado
          <span class="muted block">Para usar sem internet, com as músicas do LouvorJA deste computador ou de um pendrive.</span>
        </span>
        <button class="btn" onclick={importLocal} disabled={importing}>
          {#if importing}<LoaderCircle size={15} class="spin" /> Importando…{:else}<HardDrive size={15} /> Importar{/if}
        </button>
      </div>
      <div class="row">
        <span class="grow">Atualizar os hinos automaticamente</span>
        <input type="checkbox" class="switch" checked={s.autoUpdateCatalog} onchange={(e) => settings.save({ autoUpdateCatalog: e.currentTarget.checked })} />
      </div>
    </div>
  </section>

  <section>
    <h2>Sem internet</h2>
    <div class="group">
      <div class="row">
        <span class="grow">
          Pastas com músicas neste computador
          <span class="muted block">O 7Hinos procura aqui antes de usar a internet (instalação do LouvorJA ou pastas por álbum).</span>
        </span>
        <button class="btn" onclick={addFolder}><FolderPlus size={15} /> Adicionar</button>
      </div>
      {#each s.localSources as path (path)}
        <div class="row">
          <FolderOpen size={16} />
          <span class="grow truncate small">{path}</span>
          <button class="btn btn-plain btn-icon" aria-label="Remover pasta" title="Remover" onclick={() => removeFolder(path)}><X size={15} /></button>
        </div>
      {/each}
      <div class="row">
        <span class="grow">
          Todo o acervo no computador
          <span class="muted block">Baixa áudios e fundos de todos os hinos (alguns GB). Ideal antes de levar o computador para a igreja.</span>
        </span>
        <DownloadButton key="all" scope={{ kind: "all" }} label="Todo o acervo" text="Baixar tudo" />
      </div>
      <div class="row">
        <span class="grow">
          Guardar os hinos tocados
          <span class="muted block">Na próxima vez eles tocam mesmo sem internet.</span>
        </span>
        <input type="checkbox" class="switch" checked={s.keepPlayed} onchange={(e) => settings.save({ keepPlayed: e.currentTarget.checked })} />
      </div>
      <div class="row">
        <span class="grow">
          Arquivos baixados
          <span class="muted block">{usage === null ? "Calculando…" : formatBytes(usage)}</span>
        </span>
        <button class="btn" onclick={clearMedia} disabled={!usage}><Trash2 size={15} /> Apagar</button>
      </div>
    </div>
  </section>

  <section>
    <h2>Controle pelo celular</h2>
    <RemotePanel />
  </section>

  <section id="computador">
    <h2>Este computador</h2>
    <p class="muted">Para computador antigo ou sem internet: confira antes do culto se está tudo pronto.</p>
    <HealthPanel />
  </section>

  <section id="copia">
    <h2>Cópia de segurança</h2>
    <p class="muted">Se o computador da igreja estragar, nada do que vocês montaram se perde.</p>
    <BackupPanel />
  </section>

  <section>
    <h2>Levar para outro computador</h2>
    <p class="muted">Para a igreja sem internet: prepare tudo em casa e leve num pendrive.</p>
    <TransferPanel />
  </section>

  <section>
    <h2>Sobre</h2>
    <div class="group">
      <div class="row">
        <span class="grow">7Hinos <span class="muted">versão {version}</span></span>
        <button class="btn" onclick={() => nav.push({ name: "news" })}><Sparkles size={15} /> Novidades</button>
        <button class="btn" onclick={() => nav.push({ name: "help" })}><CircleHelp size={15} /> Ajuda</button>
        <button class="btn" onclick={() => tour.start()}><Compass size={15} /> Ver o passeio de novo</button>
      </div>
      <div class="row">
        <span class="grow">
          Atualização do aplicativo
          <span class="muted block" role="status">
            {#if updater.ready}
              A versão {updater.ready.version} já foi baixada. Instale quando não estiver no meio do culto: o 7Hinos reinicia.
            {:else if updater.status === "checking"}
              Procurando…
            {:else if updater.status === "downloading"}
              Tem versão nova. Baixando…
            {:else if updater.status === "latest"}
              Você já está na versão mais recente ({version}).
            {:else if updater.status === "error"}
              <span class="warn">Não deu para procurar agora. Confira a internet e tente de novo.</span>
            {:else}
              Confere se saiu versão nova do 7Hinos.
            {/if}
          </span>
        </span>
        {#if updater.ready}
          <button class="btn btn-primary" onclick={() => updater.installAndRestart()} disabled={updater.installing}>
            {#if updater.installing}<LoaderCircle size={15} class="spin" />{/if} Instalar versão {updater.ready.version}
          </button>
        {:else}
          <button class="btn" onclick={() => updater.checkNow()} disabled={updater.status === "checking" || updater.status === "downloading"}>
            {#if updater.status === "checking" || updater.status === "downloading"}<LoaderCircle size={15} class="spin" />{:else}<RefreshCw size={15} />{/if}
            Procurar atualização
          </button>
        {/if}
      </div>
      <div class="row">
        <span class="grow">Atualizar o aplicativo automaticamente</span>
        <input type="checkbox" class="switch" checked={s.autoUpdateApp} onchange={(e) => settings.save({ autoUpdateApp: e.currentTarget.checked })} />
      </div>
      <div class="row">
        <span class="grow">
          Problemas?
          <span class="muted block">Copie o diagnóstico ou abra os registros para enviar a quem ajuda você.</span>
        </span>
        <button class="btn" onclick={copyDiagnostics}><ClipboardCopy size={15} /> Copiar diagnóstico</button>
        <button class="btn" onclick={openLogs}><FileText size={15} /> Registros</button>
      </div>
      <div class="row">
        <span class="grow">
          Começar do zero
          <span class="muted block">Apaga tudo o que o 7Hinos guardou neste computador e abre como na primeira vez.</span>
        </span>
        <button class="btn danger" onclick={resetAll}><Trash2 size={15} /> Apagar tudo</button>
      </div>
      <div class="row">
        <span class="grow muted small">Hinos, áudios e imagens: acervo público do LouvorJA (louvorja.com.br).</span>
      </div>
    </div>
  </section>
</div>

<style>
  .font-row :global(.trigger) {
    width: 17rem;
  }

  .bible-font {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.3rem;
  }

  .hint-line {
    display: block;
    font-size: 0.82rem;
  }

  .danger {
    color: var(--danger, #d93025);
  }

  .settings {
    display: flex;
    flex-direction: column;
    gap: 2rem;
    max-width: 52rem;
    width: 100%;
    margin-inline: auto;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-height: 2rem;
  }

  .section-head h2 {
    margin: 0;
  }

  .modes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }

  .mode {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 1.1rem;
    text-align: left;
    cursor: pointer;
    transition:
      border-color var(--fast),
      box-shadow var(--fast);
  }

  .mode.selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .mode.selected :global(svg) {
    color: var(--accent);
  }

  .mode-title {
    font-weight: 650;
    font-size: 1.1rem;
    margin-top: 0.3rem;
  }

  .slides {
    display: grid;
    grid-template-columns: minmax(12rem, 20rem) 1fr;
    gap: 1rem;
    align-items: start;
  }

  .preview {
    aspect-ratio: 16 / 9;
    border-radius: var(--radius);
    overflow: hidden;
    box-shadow: var(--shadow);
  }

  .block {
    display: block;
    font-size: 0.85rem;
  }

  .small {
    font-size: 0.85rem;
  }

  .warn {
    font-size: 0.85rem;
    color: var(--warning);
  }
</style>
