// Única porta de entrada para o backend. Os componentes nunca chamam
// `invoke` diretamente: assim os nomes e tipos ficam num lugar só.

import { invoke } from "@tauri-apps/api/core";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  Album,
  BackupInfo,
  HealthCheck,
  Machine,
  BibleBook,
  BibleHit,
  BibleVersion,
  CatalogStatus,
  Collection,
  Diagnostics,
  DownloadProgress,
  Display,
  Install,
  OfflineStatus,
  Output,
  OutputRole,
  Pulpit,
  RemoteInfo,
  Deck,
  Lesson,
  LessonQuarter,
  PackageManifest,
  Scope,
  Scene,
  Settings,
  SettingsPatch,
  Song,
  UserSong,
  Verse,
  SongSummary,
  StageState,
  VideoState,
} from "./types";

export const api = {
  appVersion: () => invoke<string>("app_version"),
  diagnostics: () => invoke<Diagnostics>("diagnostics"),
  openLogs: () => invoke<void>("logs_open"),

  settings: () => invoke<Settings>("settings_get"),
  /** Só os campos enviados mudam; o backend mescla com o que já está salvo. */
  updateSettings: (patch: SettingsPatch) => invoke<Settings>("settings_update", { patch }),
  toggleFavorite: (id: number) => invoke<Settings>("favorite_toggle", { id }),
  addVideos: (paths: string[]) => invoke<Settings>("videos_add", { paths }),
  removeVideo: (path: string) => invoke<Settings>("videos_remove", { path }),
  tagVideo: (path: string, tag: string | null) => invoke<Settings>("video_tag", { path, tag }),

  catalogStatus: () => invoke<CatalogStatus>("catalog_status"),
  syncCatalog: (force = false) => invoke<CatalogStatus>("catalog_sync", { force }),
  checkCatalogNow: () => invoke<void>("catalog_check_now"),
  detectLouvorja: () => invoke<Install[]>("louvorja_detect"),
  importLouvorja: (path: string | null = null) => invoke<CatalogStatus>("louvorja_import", { path }),
  collections: () => invoke<Collection[]>("collections"),
  hymnal: (edition: "current" | "1996" = "current") =>
    invoke<SongSummary[]>("hymnal", { edition: edition === "1996" ? "1996" : null }),
  search: (query: string) => invoke<SongSummary[]>("search", { query }),
  songs: (ids: number[]) => invoke<SongSummary[]>("songs", { ids }),
  album: (id: number) => invoke<Album>("album", { id }),
  song: (id: number) => invoke<Song>("song", { id }),
  songPlayed: (id: number) => invoke<void>("song_played", { id }),
  userSongs: () => invoke<UserSong[]>("user_songs_list"),
  userSong: (id: number) => invoke<UserSong | null>("user_song_get", { id }),
  saveUserSong: (song: UserSong) => invoke<UserSong>("user_song_save", { song }),
  deleteUserSong: (id: number) => invoke<void>("user_song_delete", { id }),
  addUserMedia: (path: string) => invoke<string>("user_media_add", { path }),
  bibleVersions: () => invoke<BibleVersion[]>("bible_versions"),
  bibleBooks: () => invoke<BibleBook[]>("bible_books"),
  bibleChapter: (version: number, book: number, chapter: number) =>
    invoke<Verse[]>("bible_chapter", { version, book, chapter }),
  bibleSearch: (version: number, query: string) => invoke<BibleHit[]>("bible_search", { version, query }),
  downloadBible: () => invoke<number>("bible_download"),
  inspectPackage: (path: string) => invoke<PackageManifest>("package_inspect", { path }),
  exportPackage: (dir: string, includeVideos: boolean) =>
    invoke<PackageManifest>("package_export", { dir, includeVideos }),
  importPackage: (path: string) => invoke<PackageManifest>("package_import", { path }),
  offlineStatus: (scope: Scope) => invoke<OfflineStatus>("offline_status", { scope }),
  songsAvailable: (ids: number[]) => invoke<number[]>("songs_available", { ids }),
  startDownload: (scope: Scope, label: string) => invoke<number>("download_start", { scope, label }),
  cancelDownload: (job: number) => invoke<void>("download_cancel", { job }),
  mediaUsage: () => invoke<number>("media_usage"),
  clearMedia: () => invoke<void>("media_clear"),

  stage: () => invoke<StageState>("stage_get"),
  show: (scene: Scene) => invoke<void>("stage_show", { scene }),
  setVideo: (video: VideoState | null) => invoke<void>("stage_video", { video }),
  setPulpit: (pulpit: Pulpit) => invoke<void>("stage_pulpit", { pulpit }),
  decks: () => invoke<Deck[]>("decks_list"),
  decksDir: () => invoke<string>("decks_dir"),
  createDeck: (title: string, source: string) => invoke<Deck>("deck_create", { title, source }),
  /** Página já desenhada, enviada em bytes (sem JSON). */
  addDeckPage: (id: string, bytes: Uint8Array, ext: string) =>
    invoke<Deck>("deck_add_page", bytes, { headers: { "deck-id": id, ext } }),
  importImages: (title: string, paths: string[]) => invoke<Deck>("deck_import_images", { title, paths }),
  renameDeck: (id: string, title: string) => invoke<Deck>("deck_rename", { id, title }),
  deckProgress: (id: string, page: number) => invoke<Deck>("deck_progress", { id, page }),
  deleteDeck: (id: string) => invoke<void>("deck_delete", { id }),
  readPdf: (path: string) => invoke<ArrayBuffer>("pdf_read", { path }),
  officeToPdf: (path: string) => invoke<string>("office_to_pdf", { path }),
  lessonQuarter: (quarter?: string) => invoke<LessonQuarter>("lesson_quarter", { quarter: quarter ?? null }),
  downloadLesson: (quarter: string, lesson: Lesson) =>
    invoke<string>("lesson_download", { quarter, number: lesson.number, title: lesson.title, src: lesson.src }),
  remoteInfo: () => invoke<RemoteInfo>("remote_info"),
  remoteEnable: (enabled: boolean) => invoke<RemoteInfo>("remote_enable", { enabled }),
  remoteNewToken: () => invoke<Settings>("remote_new_token"),
  remotePublish: (status: string) => invoke<void>("remote_publish", { status }),
  /** Famílias de fonte instaladas no computador. */
  systemFonts: () => invoke<string[]>("system_fonts"),
  identifyDisplays: () => invoke<void>("displays_identify"),
  /** Apaga acervo, mídias, Bíblia, músicas e preferências, e reinicia. */
  resetAll: () => invoke<void>("reset_all"),

  displays: () => invoke<Display[]>("displays_list"),
  outputs: () => invoke<Output[]>("outputs_list"),
  projectionAvailable: () => invoke<boolean>("projection_available"),
  systemMachine: () => invoke<Machine>("system_machine"),
  systemCheck: () => invoke<HealthCheck[]>("system_check"),
  diagnosticSave: (dir: string) => invoke<string>("diagnostic_save", { dir }),
  projectionProblem: () => invoke<string | null>("projection_problem"),
  backupList: () => invoke<BackupInfo[]>("backup_list"),
  backupNow: () => invoke<BackupInfo>("backup_now"),
  backupRestore: (path: string) => invoke<void>("backup_restore", { path }),
  backupOpenFolder: () => invoke<void>("backup_open_folder"),
  rosterLoad: () => invoke<unknown>("roster_load"),
  rosterSave: (doc: unknown) => invoke<void>("roster_save", { doc }),
  saveTextFile: (path: string, contents: string) => invoke<void>("text_file_save", { path, contents }),
  openOutput: (displayId: string | null, role: OutputRole = "audience") => invoke<string>("output_open", { displayId, role }),
  closeOutput: (label: string) => invoke<void>("output_close", { label }),
  closeOutputs: () => invoke<void>("outputs_close_all"),
  /** Fecha e abre de novo todas as telas, nos mesmos lugares e papéis. */
  reopenOutputs: () => invoke<void>("outputs_reopen"),
};

export interface Events {
  "stage://changed": StageState;
  "settings://changed": Settings;
  "catalog://changed": { status: CatalogStatus; updated: boolean };
  "catalog://progress": { done: number; total: number | null };
  "download://progress": DownloadProgress;
  "displays://changed": null;
  "displays://lost": null;
  "displays://restored": null;
  /** A projeção leve não abriu neste computador; a tela foi reaberta na compatível. */
  "projection://fallback": string;
  "displays://identify": null;
  /** Uma tela não conseguiu tocar o vídeo. */
  "video://failed": { path: string; title: string };
  /** O vídeo chegou ao fim (avisado pela tela que toca o som). */
  "video://ended": { path: string };
  /** Projeção leve: onde o vídeo está, contado pelo mpv. */
  "video://position": { position: number; duration: number };
  /** Um comando do celular (próximo, anterior, tela preta, hino pelo número…). */
  "remote://command": { action: string; index?: number; query?: string };
  /** Uma tecla apertada com o foco numa tela de projeção, repassada ao controle. */
  "output://key": { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean };
  "package://progress": { done: number; total: number };
  "bible://progress": { phase: "download" | "install"; done: number; total: number };
}

export function on<K extends keyof Events>(
  event: K,
  handler: (payload: Events[K]) => void,
): Promise<UnlistenFn> {
  return listen<Events[K]>(event, (e) => handler(e.payload));
}

/** Avisa as outras janelas (as telas de projeção não têm comandos próprios). */
export function tell<K extends keyof Events>(event: K, payload: Events[K]): Promise<void> {
  return emit(event, payload);
}

/** Mensagem legível de qualquer erro vindo do backend ou do navegador. */
export function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Algo deu errado.";
}
