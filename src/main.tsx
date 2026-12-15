import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App.tsx";
import { supabase } from "./lib/supabaseClient";

// setup per https://tanstack.com/query/v5/docs/framework/react/quick-start
const queryClient = new QueryClient();

// Why here, not in signOut's onSuccess: also fires on sign-out in other tabs and session expiry
supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") queryClient.clear();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
