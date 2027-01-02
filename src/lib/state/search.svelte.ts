// A música escolhida na lista da busca: a prévia da letra mostra esta, e o
// Enter na busca toca esta (e não sempre a primeira).

import type { SongSummary } from "../types";

class SearchSelection {
  selected = $state<SongSummary | null>(null);
  /** Modo simples: o número digitado fora da busca, para a busca do início começar com ele. */
  draft = $state<string | null>(null);
}

export const searchSelection = new SearchSelection();
