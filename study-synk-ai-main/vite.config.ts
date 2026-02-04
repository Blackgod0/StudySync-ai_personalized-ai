import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Ensure backend client env vars exist at build/runtime.
  // In some environments, VITE_* vars may not be injected, while Cloud secrets are.
  const env = loadEnv(mode, process.cwd(), "");

  // Fallbacks are publishable (URL + publishable key), safe for the browser.
  const FALLBACK_URL = "https://edgkfxvlusfgvnumebbd.supabase.co";
  const FALLBACK_PUBLISHABLE_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVkZ2tmeHZsdXNmZ3ZudW1lYmJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzMzk5MzMsImV4cCI6MjA4NDkxNTkzM30.TbxswppfLHDIE_359kks-qaBPqImCk5DcBT6jza9dUE";

  const supabaseUrl =
    env.VITE_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    FALLBACK_URL;

  const supabasePublishableKey =
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    FALLBACK_PUBLISHABLE_KEY;

  return {
    // Force-replace these expressions so @/integrations/supabase/client.ts always receives values.
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(supabaseUrl),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(supabasePublishableKey),
    },
    server: {
      host: "::",
      port: 8080,
      hmr: {
        overlay: false,
      },
    },
    plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
