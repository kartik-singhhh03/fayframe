"use client";

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { SceneState } from "./types";

interface FayframeDB extends DBSchema {
  projects: {
    key: string;
    value: {
      id: string;
      updatedAt: number;
      /** Serializable scene without large blobs when possible */
      scene: Omit<
        SceneState,
        "selectedImage" | "removedBgImageUrl" | "refinedCutoutUrl"
      > & {
        selectedImage: string | null;
        removedBgImageUrl: string | null;
        refinedCutoutUrl: string | null;
      };
      /** Original + cutout as data URLs / blob URLs persisted as data URLs */
      originalDataUrl?: string | null;
      cutoutDataUrl?: string | null;
      refinedDataUrl?: string | null;
    };
  };
}

const DB_NAME = "fayframe-projects";
const DB_VERSION = 2;
const ACTIVE_ID = "active-local";
const DRAFT_META_KEY = "ff_editor_draft_meta_v1";
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export type EditorDraftMeta = {
  version: 1;
  draftId: string;
  route: "/studio" | "/remove-background";
  pendingAction?: "export" | "continue" | null;
  updatedAt: number;
  expiresAt: number;
};

let dbPromise: Promise<IDBPDatabase<FayframeDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<FayframeDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("projects")) {
          db.createObjectStore("projects", { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export function writeDraftMeta(meta: Omit<EditorDraftMeta, "version" | "expiresAt" | "updatedAt"> & Partial<Pick<EditorDraftMeta, "pendingAction">>) {
  if (typeof window === "undefined") return;
  const record: EditorDraftMeta = {
    version: 1,
    draftId: meta.draftId,
    route: meta.route,
    pendingAction: meta.pendingAction ?? null,
    updatedAt: Date.now(),
    expiresAt: Date.now() + DRAFT_TTL_MS,
  };
  try {
    sessionStorage.setItem(DRAFT_META_KEY, JSON.stringify(record));
    localStorage.setItem(DRAFT_META_KEY, JSON.stringify(record));
  } catch {
    /* quota / private mode */
  }
}

export function readDraftMeta(): EditorDraftMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      sessionStorage.getItem(DRAFT_META_KEY) ||
      localStorage.getItem(DRAFT_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EditorDraftMeta;
    if (!parsed || parsed.version !== 1) return null;
    if (Date.now() > parsed.expiresAt) {
      clearDraftMeta();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraftMeta() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(DRAFT_META_KEY);
    localStorage.removeItem(DRAFT_META_KEY);
  } catch {
    /* ignore */
  }
}

/** Persist current scene before OAuth navigation so images survive the redirect. */
export async function checkpointBeforeAuth(
  scene: SceneState,
  route: EditorDraftMeta["route"],
  pendingAction?: EditorDraftMeta["pendingAction"]
) {
  await saveActiveProject(scene);
  writeDraftMeta({
    draftId: ACTIVE_ID,
    route,
    pendingAction: pendingAction ?? "continue",
  });
}

async function blobUrlToDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith("data:")) return url;
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function saveActiveProject(scene: SceneState) {
  const db = await getDb();
  const [originalDataUrl, cutoutDataUrl, refinedDataUrl] = await Promise.all([
    blobUrlToDataUrl(scene.selectedImage),
    blobUrlToDataUrl(scene.removedBgImageUrl),
    blobUrlToDataUrl(scene.refinedCutoutUrl),
  ]);

  await db.put("projects", {
    id: ACTIVE_ID,
    updatedAt: Date.now(),
    scene: {
      ...scene,
      selectedImage: originalDataUrl,
      removedBgImageUrl: cutoutDataUrl,
      refinedCutoutUrl: refinedDataUrl,
    },
    originalDataUrl,
    cutoutDataUrl,
    refinedDataUrl,
  });
}

export async function loadActiveProject(): Promise<SceneState | null> {
  const db = await getDb();
  const row = await db.get("projects", ACTIVE_ID);
  if (!row?.scene) return null;
  return {
    ...row.scene,
    selectedImage: row.originalDataUrl || row.scene.selectedImage,
    removedBgImageUrl: row.cutoutDataUrl || row.scene.removedBgImageUrl,
    refinedCutoutUrl: row.refinedDataUrl || row.scene.refinedCutoutUrl,
  } as SceneState;
}

export async function clearActiveProject() {
  const db = await getDb();
  await db.delete("projects", ACTIVE_ID);
}
