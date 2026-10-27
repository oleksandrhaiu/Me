// Обращения к process.env записаны целиком, чтобы Next.js мог подставить их при сборке.
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Не заданы ключи Supabase: скопируйте .env.example в .env.local и заполните");
  }
  return { url, key };
}
