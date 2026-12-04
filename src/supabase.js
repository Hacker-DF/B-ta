import { createClient } from "@supabase/supabase-js";

// Adresse et clé publique du projet Supabase, lues dans le fichier .env.local.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    "Configuration Supabase manquante : crée le fichier .env.local à partir de .env.example (voir README)."
  );
}

// Client unique, partagé par toute l'appli. La session est gardée dans le navigateur par Supabase.
export const supabase = createClient(url, anonKey);
