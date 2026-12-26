import { revalidateTag, unstable_cache } from "next/cache";

export const CACHE_TAGS = {
  clinic: (clinicId: string) => `clinic:${clinicId}`,
  adminOverview: () => "admin:overview",
  activeClinics: () => "pilot:active_clinics",
  userPhone: (phone: string) => `user:phone:${phone}`,
} as const;

/**
 * Safely invalidates a Next.js cache tag (no-op when running outside a Next.js
 * request/server context, e.g. inside `node --test` unit tests).
 */
export function safeRevalidateTag(tag: string): void {
  try {
    revalidateTag(tag);
  } catch {
    // Expected outside Next.js server runtime (CLI scripts / unit tests)
  }
}

export function invalidateClinicCache(clinicId: string): void {
  if (!clinicId) return;
  safeRevalidateTag(CACHE_TAGS.clinic(clinicId));
}

export function invalidateAdminCache(): void {
  safeRevalidateTag(CACHE_TAGS.adminOverview());
  safeRevalidateTag(CACHE_TAGS.activeClinics());
}

export function invalidateUserPhoneCache(phone: string): void {
  if (!phone) return;
  safeRevalidateTag(CACHE_TAGS.userPhone(phone));
}

/**
 * Wraps a server data loader in Next.js tag-based Data Cache (`unstable_cache`)
 * so repeated page loads reuse cached data until a write invalidates the tag
 * (or the safety TTL expires).
 */
export function cachedServerRead<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  keyParts: string[],
  tagsBuilder: (...args: TArgs) => string[],
  revalidateSeconds = 120
): (...args: TArgs) => Promise<TResult> {
  return (...args: TArgs) => {
    const dynamicTags = tagsBuilder(...args);
    const cacheKey = [
      ...keyParts,
      ...args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))),
    ];
    return unstable_cache(() => fn(...args), cacheKey, {
      tags: dynamicTags,
      revalidate: revalidateSeconds,
    })();
  };
}
