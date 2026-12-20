import { createClient } from "@supabase/supabase-js";

// REACT_APP_API_URL apunta a `https://<proyecto>.supabase.co/rest/v1`;
// si no se define REACT_APP_SUPABASE_URL se deriva de ahí.
const supabaseUrl =
  process.env.REACT_APP_SUPABASE_URL ||
  (process.env.REACT_APP_API_URL || "").replace(/\/rest\/v1\/?$/, "");

const supabaseAnonKey = process.env.REACT_APP_SUPABASE_CLIENT_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(
  /^https?:\/\//.test(supabaseUrl) && supabaseAnonKey
);

export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : "http://localhost",
  isSupabaseConfigured ? supabaseAnonKey : "public-anon-key",
  { auth: { persistSession: true, autoRefreshToken: true } }
);
