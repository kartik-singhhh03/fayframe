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
const DB_VERSION = 1;
const ACTIVE_ID = "active-local";

let dbPromise: Promise<IDBPDatabase<FayframeDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<FayframeDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore("projects", { keyPath: "id" });
      },
    });
  }
  return dbPromise;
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
