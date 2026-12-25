/* stands in for the prototypes' hosted shell: the same few names, with nothing hosted behind them */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

export function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export async function fileToBase64(file: Blob): Promise<{ dataBase64: string; mimeType: string }> {
  return { dataBase64: bytesToBase64(new Uint8Array(await file.arrayBuffer())), mimeType: file.type };
}
/* the slim bar already covers the notch */
export function SafeAreaTopScrim(_props: Record<string, unknown>) {
  return null;
}
export function start(app: ReactNode) {
  /* the library was put back from a file: open again on it, never save old words over it */
  try {
    new BroadcastChannel("stitch-library").onmessage = (e) => {
      if (e.data?.t === "restored" && !(window as unknown as { stitchBusy?: () => boolean }).stitchBusy?.()) location.reload();
    };
  } catch {
    /* an older browser: it opens on the new copy next time */
  }
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: 1, refetchOnWindowFocus: false, networkMode: "always" },
      mutations: { retry: 2, networkMode: "always" },
    },
  });
  const el = document.getElementById("root");
  if (!el) throw new Error("missing #root");
  createRoot(el).render(
    <StrictMode>
      <QueryClientProvider client={client}>{app}</QueryClientProvider>
    </StrictMode>,
  );
}
