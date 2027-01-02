<!--
  Lista de atalhos do teclado (tecla ?). Sai com Esc, com ? de novo, com o
  botão Fechar ou clicando fora. As teclas vêm de lib/shortcuts.ts.
-->
<script lang="ts">
  import { Keyboard, X } from "@lucide/svelte";
  import { SHORTCUT_GROUPS } from "../lib/shortcuts";
  import { keyboard } from "../lib/state/keyboard.svelte";
  import { settings } from "../lib/state/settings.svelte";

  let closeButton = $state<HTMLButtonElement>();
  let panel = $state<HTMLElement>();
  let returnTo: HTMLElement | null = null;

  $effect(() => {
    if (!keyboard.helpOpen) return;
    returnTo = document.activeElement as HTMLElement | null;
    closeButton?.focus();
    return () => returnTo?.focus?.();
  });

  const close = () => (keyboard.helpOpen = false);

  // No modo simples só aparecem os atalhos que valem nele.
  const groups = $derived(
    settings.current.mode === "simple"
      ? SHORTCUT_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.fullOnly) })).filter((g) => g.items.length)
      : SHORTCUT_GROUPS,
  );

  function onKey(e: KeyboardEvent) {
    if (!keyboard.helpOpen) return;
    if (e.key === "Escape") {
      close();
    } else if (e.key === "Tab" && panel) {
      // O foco não sai da lista enquanto ela estiver aberta.
      const items = [...panel.querySelectorAll<HTMLElement>("button, [tabindex='0']")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) last.focus();
      else if (!e.shiftKey && document.activeElement === last) first.focus();
      else return;
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
</script>

<svelte:window onkeydowncapture={onKey} />

{#if keyboard.helpOpen}
  <div class="backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
    <div class="dialog card" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title" bind:this={panel}>
      <header>
        <Keyboard size={22} />
        <h2 id="shortcuts-title">Atalhos do teclado</h2>
        <button class="btn btn-plain btn-icon" aria-label="Fechar" title="Fechar (Esc)" bind:this={closeButton} onclick={close}><X size={18} /></button>
      </header>
      <p class="muted intro">Dá para conduzir o culto todo sem mouse. Os atalhos não valem enquanto você digita num campo.</p>
      <!-- Com o foco na lista, as setas rolam (ela pode não caber na tela). -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="scroll body" tabindex="0" role="region" aria-label="Lista de atalhos">
        {#each groups as group (group.title)}
          <section>
            <h3>{group.title}</h3>
            <dl>
              {#each group.items as item (item.label)}
                <div class="row">
                  <dt>
                    {#each item.keys as key, i (i)}
                      {#if i > 0}<span class="sep">{item.keys.length === 2 && item.keys[0] === item.keys[1] ? "" : "ou"}</span>{/if}<kbd>{key}</kbd>
                    {/each}
                  </dt>
                  <dd>{item.label}</dd>
                </div>
              {/each}
            </dl>
          </section>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 210;
    display: grid;
    place-items: center;
    background: rgba(0, 0, 0, 0.45);
  }

  .dialog {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    width: min(44rem, calc(100vw - 2rem));
    max-height: calc(100vh - 3rem);
    padding: 1.1rem 1.25rem 1rem;
    box-shadow: var(--shadow-l);
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  header :global(svg) {
    color: var(--accent);
  }

  h2 {
    flex: 1;
    margin: 0;
    font-size: 1.25rem;
  }

  .intro {
    margin: 0;
    font-size: 0.9rem;
  }

  .body {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-height: 0;
    padding-right: 0.25rem;
  }

  h3 {
    margin: 0 0 0.35rem;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--text-2);
  }

  dl {
    margin: 0;
    display: flex;
    flex-direction: column;
  }

  .row {
    display: grid;
    grid-template-columns: 13rem 1fr;
    gap: 0.75rem;
    align-items: baseline;
    padding: 0.35rem 0;
    border-top: 1px solid var(--border);
  }

  dt {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.3rem;
  }

  dd {
    margin: 0;
  }

  kbd {
    display: inline-block;
    min-width: 1.7rem;
    padding: 0.1rem 0.45rem;
    border: 1px solid var(--border-strong);
    border-bottom-width: 2px;
    border-radius: var(--radius-s);
    background: var(--surface);
    font: 600 0.85rem var(--font-ui);
    text-align: center;
    white-space: nowrap;
  }

  .sep {
    font-size: 0.78rem;
    color: var(--text-3);
  }
</style>
