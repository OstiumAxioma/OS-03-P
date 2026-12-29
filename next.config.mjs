// configure-pages returns an empty path for a root site. An unset variable
// selects the normal Next.js server, including the POST /api/studies route.
const pages = process.env.PAGES_BASE_PATH !== undefined;
const basePath = (process.env.PAGES_BASE_PATH ?? "").replace(/\/+$/, "");

/** @type {import('next').NextConfig} */
const server = {
  output: "standalone",
  serverExternalPackages: ["@itk-wasm/dicom", "@itk-wasm/image-io", "itk-wasm"],
  outputFileTracingExcludes: {
    "/api/studies": ["./src/**/*", "./docs/**/*", "./vitest.config.ts", "./tsconfig.json"]
  }
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  transpilePackages: ["@kitware/vtk.js"],
  basePath,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_PAGES: String(pages)
  },
  ...(pages ? {
    output: "export",
    trailingSlash: true,
    // The public pages are TSX. Exclude server-only route.ts handlers.
    pageExtensions: ["tsx"]
  } : server)
};

export default nextConfig;
