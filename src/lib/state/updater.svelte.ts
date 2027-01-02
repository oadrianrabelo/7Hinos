// Atualização automática do app: verifica em silêncio, baixa em segundo plano
// e só pede para reiniciar quando já está tudo pronto.

import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { errorMessage } from "../api";

/** O que aconteceu na última vez que a pessoa clicou em "Procurar atualização". */
export type CheckStatus = "idle" | "checking" | "downloading" | "latest" | "error";

class Updater {
  ready = $state<Update | null>(null);
  installing = $state(false);
  status = $state<CheckStatus>("idle");
  /** Detalhe técnico do erro, para o diagnóstico. */
  error = $state("");

  /** "Procurar atualização": confere na hora e já baixa, se houver. */
  async checkNow() {
    if (this.ready || this.status === "checking" || this.status === "downloading") return;
    this.status = "checking";
    this.error = "";
    try {
      const update = await check();
      if (!update) {
        this.status = "latest";
        return;
      }
      this.status = "downloading";
      await update.download();
      this.ready = update;
      this.status = "idle";
    } catch (e) {
      this.error = errorMessage(e);
      this.status = "error";
    }
  }

  async checkInBackground() {
    try {
      const update = await check();
      if (!update) return;
      await update.download();
      this.ready = update;
    } catch {
      // Sem internet ou sem release publicada: tenta na próxima abertura.
    }
  }

  async installAndRestart() {
    if (!this.ready) return;
    this.installing = true;
    try {
      await this.ready.install();
      await relaunch();
    } finally {
      this.installing = false;
    }
  }
}

export const updater = new Updater();
