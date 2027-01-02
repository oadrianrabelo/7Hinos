<script lang="ts">
  import { BookMarked, BookOpen, CalendarDays, CircleHelp, Clock, Dices, Film, Heart, House, Keyboard, Library, ListMusic, Megaphone, MonitorPlay, Presentation, Music4, Settings } from "@lucide/svelte";
  import SearchField from "../components/SearchField.svelte";
  import { playSong } from "../lib/actions";
  import { api } from "../lib/api";
  import { nav, type Route } from "../lib/state/nav.svelte";
  import { outputs } from "../lib/state/outputs.svelte";
  import { searchSelection } from "../lib/state/search.svelte";
  import { setlist } from "../lib/state/setlist.svelte";
  import { keyboard } from "../lib/state/keyboard.svelte";
  import { SECTION_KEYS } from "../lib/shortcuts";

  let query = $state("");
  let search: SearchField;

  /** Foca a busca; com `initial`, já começa a digitar (ex.: o número do hino). */
  export function focusSearch(initial?: string) {
    if (initial === undefined) return search?.focus();
    query = initial;
    onSearch(initial);
    search?.focus(false);
  }

  /** Enter na busca: toca a música escolhida na lista (de início, a primeira). */
  async function onSubmit(value: string) {
    if (!value.trim()) return;
    const song = searchSelection.selected ?? (await api.search(value))[0];
    if (!song) return;
    // Sai da busca para as setas, o espaço e o B irem direto para a apresentação.
    search?.blur();
    await playSong(song);
  }

  /** Atalho Ctrl+N de cada seção, se tiver. */
  function hint(route: Route["name"]) {
    const i = (SECTION_KEYS as readonly string[]).indexOf(route);
    return i >= 0 ? `Ctrl+${i + 1}` : undefined;
  }

  const items = [
    { route: { name: "home" }, label: "Início", icon: House },
    { route: { name: "setlist" }, label: "Culto de hoje", icon: ListMusic },
    { route: { name: "roster" }, label: "Escala", icon: CalendarDays },
    { route: { name: "hymnal" }, label: "Hinário", icon: BookOpen },
    { route: { name: "bible" }, label: "Bíblia", icon: BookMarked },
    { route: { name: "decks" }, label: "Apresentações", icon: Presentation },
    { route: { name: "screen" }, label: "Avisos e relógio", icon: Megaphone },
    { route: { name: "draw" }, label: "Sorteio", icon: Dices },
    { route: { name: "collections" }, label: "Coletâneas", icon: Library },
    { route: { name: "favorites" }, label: "Favoritos", icon: Heart },
    { route: { name: "recent" }, label: "Recentes", icon: Clock },
    { route: { name: "mysongs" }, label: "Minhas músicas", icon: Music4 },
    { route: { name: "videos" }, label: "Vídeos", icon: Film },
  ] satisfies { route: Route; label: string; icon: unknown }[];

  /** Seção ativa: a primeira rota da pilha depois do início. */
  const section = $derived(nav.stack[1]?.name ?? "home");

  function onSearch(value: string) {
    if (value.trim()) nav.push({ name: "search", query: value });
    else if (nav.current.name === "search") nav.back();
  }

  $effect(() => {
    if (nav.current.name !== "search") query = "";
  });
</script>

<nav class="sidebar">
  <div class="drag" data-tauri-drag-region></div>
  <div class="brand" data-tauri-drag-region>
    <img src="/icon.png" alt="" width="26" height="26" />
    <span>7Hinos</span>
  </div>
  <div class="search" data-tour="search"><SearchField bind:this={search} bind:value={query} placeholder="Buscar hinos" oninput={onSearch} onsubmit={onSubmit} /></div>

  <ul>
    {#each items as item (item.label)}
      <li>
        <button class="item" class:active={section === item.route.name} data-tour={item.route.name} title={hint(item.route.name) && `${item.label} (${hint(item.route.name)})`} onclick={() => nav.reset(item.route)}>
          <item.icon size={17} />
          {item.label}
          {#if item.route.name === "setlist" && setlist.items.length}
            <span class="count">{setlist.items.length}</span>
          {/if}
        </button>
      </li>
    {/each}
  </ul>

  <div class="spacer"></div>

  <ul>
    <li>
      <button class="item" class:active={section === "displays"} data-tour="displays" onclick={() => nav.reset({ name: "displays" })}>
        <MonitorPlay size={17} />
        Telas
        {#if outputs.isProjecting}<span class="dot" title="Projetando"></span>{/if}
      </button>
    </li>
    <li>
      <button class="item" class:active={section === "settings"} onclick={() => nav.reset({ name: "settings" })}>
        <Settings size={17} />
        Ajustes
      </button>
    </li>
    <li>
      <button class="item" class:active={section === "help"} data-tour="help" title="Ajuda (F1)" onclick={() => nav.reset({ name: "help" })}>
        <CircleHelp size={17} />
        Ajuda
      </button>
    </li>
    <li>
      <button class="item" title="Atalhos do teclado (?)" onclick={() => (keyboard.helpOpen = true)}>
        <Keyboard size={17} />
        Atalhos
        <kbd class="key">?</kbd>
      </button>
    </li>
  </ul>
</nav>

<style>
  .sidebar {
    display: flex;
    flex-direction: column;
    width: clamp(12rem, 17vw, 14.5rem);
    flex: none;
    padding: 0 0.75rem 0.9rem;
    background: var(--sidebar);
    border-right: 1px solid var(--border);
  }

  /* Espaço para os botões de janela do macOS. */
  .drag {
    height: 1.6rem;
    flex: none;
  }

  :global([data-platform="mac"]) .drag {
    height: 2.6rem;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.4rem 0.5rem 0.9rem;
    font-weight: 700;
    font-size: 1.05rem;
    letter-spacing: -0.01em;
  }

  .brand img {
    border-radius: 7px;
    pointer-events: none;
  }

  .search {
    margin-bottom: 0.9rem;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .item {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    width: 100%;
    height: 2.15rem;
    padding: 0 0.65rem;
    border: 0;
    border-radius: var(--radius-s);
    background: transparent;
    text-align: left;
    font-weight: 500;
    cursor: pointer;
    transition: background var(--fast);
  }

  .item :global(svg) {
    color: var(--accent);
  }

  .item:hover {
    background: var(--hover);
  }

  .item.active {
    background: var(--active);
    font-weight: 600;
  }

  .spacer {
    flex: 1;
  }

  .count {
    margin-left: auto;
    min-width: 1.3rem;
    padding: 0 0.35rem;
    border-radius: 1rem;
    background: var(--accent);
    color: #fff;
    font-size: 0.72rem;
    font-weight: 700;
    text-align: center;
  }

  .key {
    margin-left: auto;
    padding: 0 0.35rem;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-s);
    font: 600 0.72rem var(--font-ui);
    color: var(--text-2);
  }

  .dot {
    width: 0.5rem;
    height: 0.5rem;
    margin-left: auto;
    border-radius: 50%;
    background: var(--live);
    animation: pulse 1.6s ease-in-out infinite;
  }
</style>
