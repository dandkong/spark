export const runtimeFetch: typeof fetch = async (input, init) => {
  if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) {
    return globalThis.fetch(input, init);
  }

  const { fetch: tauriFetch } = await import("@tauri-apps/plugin-http");
  return tauriFetch(input, init);
};
