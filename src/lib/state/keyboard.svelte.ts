// Estado dos atalhos de teclado: a lista de atalhos aberta e o "Esc de novo
// para encerrar", que evita parar um hino com um toque sem querer.

import { STOP_CONFIRM_MS } from "../shortcuts";

class Keyboard {
  /** A tela com a lista de atalhos (tecla ?). */
  helpOpen = $state(false);
  #armedAt = 0;

  /**
   * Primeiro Esc só avisa; o segundo, logo em seguida, confirma.
   * Devolve `true` quando é para encerrar.
   */
  confirmStop(now = Date.now()): boolean {
    if (now - this.#armedAt < STOP_CONFIRM_MS) {
      this.#armedAt = 0;
      return true;
    }
    this.#armedAt = now;
    return false;
  }

  cancelStop() {
    this.#armedAt = 0;
  }
}

export const keyboard = new Keyboard();
