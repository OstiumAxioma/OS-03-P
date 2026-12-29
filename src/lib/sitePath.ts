// Link and router.push add the Next.js base path automatically. Raw URLs
// from browser history and assets loaded outside Next need the same prefix.
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function scenePath(pathname: string, prefix = basePath) {
  const path = pathname === prefix || pathname.startsWith(prefix + "/")
    ? pathname.slice(prefix.length)
    : pathname;
  return path.replace(/\/+$/, "") || "/";
}
