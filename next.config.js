/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // @google/model-viewer ships ESM that touches `window`; transpile it for SSR-safety.
  transpilePackages: ['@google/model-viewer'],
  // MediaPipe loads its WASM at runtime from a CDN; no special webpack rules needed.
};

module.exports = nextConfig;
