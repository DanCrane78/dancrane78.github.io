import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { start } from "../shell/sdk";
import { App } from "./App";
import { onChange } from "./api";

// everything is on this device, so nothing waits for a signal
const client = new QueryClient({ defaultOptions: { queries: { networkMode: "always", retry: 1 }, mutations: { networkMode: "always" } } });
onChange(() => void client.invalidateQueries());
start(
  <QueryClientProvider client={client}>
    <App />
  </QueryClientProvider>,
);
