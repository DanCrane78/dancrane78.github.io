/* take. in dep.: dep.'s entry point for the prototype's App, in place
   of the prototype's platform shell (prototype/client/src/main.tsx).
   take. reads no server, so the shell's query client is not needed. */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("missing #root");

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
