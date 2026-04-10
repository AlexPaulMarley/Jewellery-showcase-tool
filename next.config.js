/** @type {import('next').NextConfig} */

// Static export so the whole app can be hosted on any free static host
// (GitHub Pages, Cloudflare Pages, Netlify, etc.). All dynamic state lives
// in the client (camera, MediaPipe, three.js); the catalog is a static JSON
// manifest, so there's nothing the server needs to do at request time.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const nextConfig = {
  reactStrictMode: true,
  output: 'export',
  // GitHub Pages serves project sites under /<repo>/, so we need a basePath
  // matching the repo name. Other hosts (Cloudflare Pages, Netlify, custom
  // domains) can leave NEXT_PUBLIC_BASE_PATH unset.
  basePath: basePath || undefined,
  assetPrefix: basePath || undefined,
  // next/image's optimizer needs a server; static export must use raw <img>.
  images: { unoptimized: true },
  trailingSlash: true,
  // @google/model-viewer ships ESM that touches `window`; transpile it.
  transpilePackages: ['@google/model-viewer'],
};

module.exports = nextConfig;
