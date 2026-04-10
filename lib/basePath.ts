// Resolves asset paths under the configured basePath.
//
// Next.js automatically prefixes <Link>, useRouter().push, and <Image> with
// `basePath`, but raw asset URLs we hand to <model-viewer src> or three.js
// GLTFLoader are not touched. Use `withBase("/models/foo.glb")` for those.
//
// NEXT_PUBLIC_BASE_PATH must match `basePath` in next.config.js. It's read at
// build time and inlined into both server and client bundles.

export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export function withBase(path: string): string {
  if (!path.startsWith('/')) return path;
  return `${basePath}${path}`;
}
