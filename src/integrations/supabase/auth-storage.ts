/**
 * Where Supabase keeps the signed-in session.
 *
 * This replaces a broker that forwarded the session to an external editor over postMessage.
 * Outside that editor the broker already fell through to localStorage, so behaviour here is
 * unchanged for every real user of the app.
 */
export function sessionStorageAdapter(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const storage = localStorage;
    // Storage at quota can still hold a session worth restoring, so probe with a read.
    storage.getItem("__smartmind_storage_probe__");
    return storage;
  } catch {
    // Private browsing can block storage entirely; Supabase then keeps the session in memory.
    return undefined;
  }
}
