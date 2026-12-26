import fs from "fs";
import path from "path";
import { isDemoMode } from "@/lib/env";
import type { DatabaseState } from "./interfaces";
import { createSeedData } from "./seed-data";

const STORE_FILE = path.join(process.cwd(), ".data", "demo-store.json");

const globalForStore = globalThis as unknown as {
  __healthcareDemoStore?: DatabaseState;
};

function shouldPersistToDisk(): boolean {
  return (
    isDemoMode() &&
    process.env.DEMO_STORE_IN_MEMORY !== "1" &&
    process.env.NODE_ENV !== "test"
  );
}

function loadFromDisk(): DatabaseState | null {
  if (!shouldPersistToDisk()) return null;
  try {
    if (!fs.existsSync(STORE_FILE)) return null;
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    return JSON.parse(raw) as DatabaseState;
  } catch {
    return null;
  }
}

export function saveDemoStore(state?: DatabaseState): void {
  const target = state || globalForStore.__healthcareDemoStore;
  if (!target || !shouldPersistToDisk()) return;
  try {
    const dir = path.dirname(STORE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(target, null, 2), "utf8");
    fs.renameSync(tmp, STORE_FILE);
  } catch {
    // Non-fatal in read-only serverless environments
  }
}

export function getDemoStore(): DatabaseState {
  if (!globalForStore.__healthcareDemoStore) {
    const fromDisk = loadFromDisk();
    const hasValidDemoSeed =
      !isDemoMode() ||
      (Array.isArray(fromDisk?.users) &&
        fromDisk.users.some((u) => u.is_demo === true));
    if (
      fromDisk &&
      Array.isArray(fromDisk.clinics) &&
      fromDisk.clinics.length > 0 &&
      hasValidDemoSeed
    ) {
      globalForStore.__healthcareDemoStore = fromDisk;
    } else {
      globalForStore.__healthcareDemoStore = createSeedData();
      saveDemoStore(globalForStore.__healthcareDemoStore);
    }
  }
  return globalForStore.__healthcareDemoStore;
}

export function resetDemoStore(): DatabaseState {
  const fresh = createSeedData();
  globalForStore.__healthcareDemoStore = fresh;
  saveDemoStore(fresh);
  return fresh;
}
