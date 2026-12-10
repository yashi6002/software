import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { SupabaseDatabase } from "@/types/database";

let cachedClient: SupabaseClient<SupabaseDatabase> | null = null;

function resolveSupabaseEnv(): { url: string; apiKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const apiKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";
  return { url, apiKey };
}

/**
 * Supabase の環境変数が設定されているか判定する
 */
export function isSupabaseConfigured(): boolean {
  const { url, apiKey } = resolveSupabaseEnv();
  return url.length > 0 && apiKey.length > 0;
}

/**
 * 型付き Supabase クライアントを返す（環境変数未設定時は null）
 */
export function getSupabaseClient(): SupabaseClient<SupabaseDatabase> | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (cachedClient) {
    return cachedClient;
  }

  const { url, apiKey } = resolveSupabaseEnv();
  cachedClient = createClient<SupabaseDatabase>(url, apiKey);
  return cachedClient;
}
