// Proteção para mouse com defeito, que manda dois cliques num só: o segundo
// clique logo em seguida, no mesmo lugar, é ignorado, e o clique duplo deixa
// de tocar ou trocar hinos sem querer. Vale por computador (o mouse é dele).

/** Dois cliques mais próximos que isso no mesmo elemento contam como um. */
export const REPEAT_MS = 450;

const KEY = "7hinos.clickGuard";

/** Decide quais cliques passam. Separado do DOM para dar para testar. */
export class ClickFilter {
  #last: { target: unknown; at: number } | null = null;

  constructor(readonly windowMs = REPEAT_MS) {}

  /** `true` se o clique deve ser ignorado (repetição do anterior). */
  swallow(target: unknown, at: number): boolean {
    const last = this.#last;
    if (last && last.target === target && at - last.at < this.windowMs) {
      // Um terceiro clique colado no segundo também é eco do mesmo toque.
      this.#last = { target, at };
      return true;
    }
    this.#last = { target, at };
    return false;
  }
}

export function clickGuardEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function setClickGuard(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, "on");
    else localStorage.removeItem(KEY);
  } catch {
    // Sem armazenamento: vale só até fechar o app.
  }
}

/** O elemento que recebe o clique de verdade (o botão, não o ícone dentro dele). */
function clickable(target: EventTarget | null): Element | null {
  const el = target instanceof Element ? target : null;
  return el?.closest("button, a, input, select, label, [role='button'], [role='option'], li") ?? el;
}

/**
 * Liga a proteção na janela. `enabled` é lido a cada clique, para a opção
 * valer na hora. Devolve a função que desliga.
 */
export function installClickGuard(win: Window, enabled: () => boolean): () => void {
  const filter = new ClickFilter();
  const onClick = (e: MouseEvent) => {
    if (!enabled() || e.detail === 0) return; // detail 0: Enter/Espaço no teclado.
    if (filter.swallow(clickable(e.target), e.timeStamp)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  const onDouble = (e: MouseEvent) => {
    if (!enabled()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  win.addEventListener("click", onClick, true);
  win.addEventListener("dblclick", onDouble, true);
  return () => {
    win.removeEventListener("click", onClick, true);
    win.removeEventListener("dblclick", onDouble, true);
  };
}
