"use client";

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { SceneState } from "./types";
import {
  createManagedObjectUrl,
  dataUrlToBlob,
  ensureBlobFromUrl,
} from "./image-source";

interface FayframeDB extends DBSchema {
  projects: {
    key: string;
    value: {
      id: string;
      updatedAt: number;
      /** Serializable scene — image fields may be null; blobs stored separately */
      scene: Omit<
        SceneState,
        "selectedImage" | "removedBgImageUrl" | "refinedCutoutUrl"
      > & {
        selectedImage: string | null;
        removedBgImageUrl: string | null;
        refinedCutoutUrl: string | null;
      };
      /** Preferred: raw Blobs (IDB-friendly, avoids huge data-URL decode failures) */
      originalBlob?: Blob | null;
      cutoutBlob?: Blob | null;
      refinedBlob?: Blob | null;
      /** Legacy v1/v2 fields */
      originalDataUrl?: string | null;
      cutoutDataUrl?: string | null;
      refinedDataUrl?: string | null;
    };
  };
}

const DB_NAME = "fayframe-projects";
/** v3: store Blobs instead of only data URLs for reliable mobile restore/export */
const DB_VERSION = 3;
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

export function writeDraftMeta(
  meta: Omit<EditorDraftMeta, "version" | "expiresAt" | "updatedAt"> &
    Partial<Pick<EditorDraftMeta, "pendingAction">>
) {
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

async function resolveBlob(url: string | null): Promise<Blob | null> {
  return ensureBlobFromUrl(url);
}

/** Skip persisting enormous camera files that blow mobile IDB quotas. */
const MAX_PERSIST_BYTES = 12 * 1024 * 1024;

function cappedBlob(blob: Blob | null): Blob | null {
  if (!blob) return null;
  if (blob.size > MAX_PERSIST_BYTES) return null;
  return blob;
}

export async function saveActiveProject(scene: SceneState) {
  const db = await getDb();
  const [originalBlob, cutoutBlob, refinedBlob] = await Promise.all([
    resolveBlob(scene.selectedImage),
    resolveBlob(scene.removedBgImageUrl),
    resolveBlob(scene.refinedCutoutUrl),
  ]);

  const record = {
    id: ACTIVE_ID,
    updatedAt: Date.now(),
    scene: {
      ...scene,
      // Do not persist ephemeral blob: URLs — restore from Blobs on load.
      selectedImage: null,
      removedBgImageUrl: null,
      refinedCutoutUrl: null,
    },
    originalBlob: cappedBlob(originalBlob),
    cutoutBlob: cappedBlob(cutoutBlob),
    refinedBlob: cappedBlob(refinedBlob),
    originalDataUrl: null as string | null,
    cutoutDataUrl: null as string | null,
    refinedDataUrl: null as string | null,
  };

  try {
    await db.put("projects", record);
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === "QuotaExceededError" ||
        err.name === "NS_ERROR_DOM_QUOTA_REACHED");
    if (isQuota) {
      // Preserve scene metadata without image blobs so the project isn't lost.
      try {
        await db.put("projects", {
          ...record,
          originalBlob: null,
          cutoutBlob: null,
          refinedBlob: null,
        });
      } catch {
        /* still surface quota */
      }
      throw err;
    }
    throw err;
  }
}

async function blobToManagedUrl(
  blob: Blob | null | undefined,
  legacyDataUrl: string | null | undefined
): Promise<string | null> {
  if (blob && blob.size > 0) {
    return createManagedObjectUrl(blob);
  }
  if (legacyDataUrl?.startsWith("data:")) {
    try {
      const fromData = await dataUrlToBlob(legacyDataUrl);
      return createManagedObjectUrl(fromData);
    } catch {
      return null;
    }
  }
  if (legacyDataUrl?.startsWith("blob:")) {
    // Stale blob URL from an older session — unusable after reload.
    return null;
  }
  return null;
}

export async function loadActiveProject(): Promise<SceneState | null> {
  const db = await getDb();
  const row = await db.get("projects", ACTIVE_ID);
  if (!row?.scene) return null;

  const [selectedImage, removedBgImageUrl, refinedCutoutUrl] =
    await Promise.all([
      blobToManagedUrl(row.originalBlob, row.originalDataUrl || row.scene.selectedImage),
      blobToManagedUrl(row.cutoutBlob, row.cutoutDataUrl || row.scene.removedBgImageUrl),
      blobToManagedUrl(row.refinedBlob, row.refinedDataUrl || row.scene.refinedCutoutUrl),
    ]);

  if (!selectedImage) return null;

  return {
    ...row.scene,
    selectedImage,
    removedBgImageUrl,
    refinedCutoutUrl,
  } as SceneState;
}

export async function clearActiveProject() {
  const db = await getDb();
  await db.delete("projects", ACTIVE_ID);
}
