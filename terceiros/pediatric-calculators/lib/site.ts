export function safePublicUrl(
  value: string | undefined,
  fallback = "",
): string {
  if (!value) return fallback;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.toString()
      : fallback;
  } catch {
    return fallback;
  }
}
export const portalUrl = safePublicUrl(
  process.env.NEXT_PUBLIC_PORTAL_URL,
  "https://appnapediatrics.org/",
);
