/** Rebuild the isolated React runtime after changing React versions. No model code or remote CDN. */
import { build } from "esbuild";
await build({
  stdin: { contents: `import * as R from "react";import * as C from "react-dom/client";import * as J from "react/jsx-runtime";globalThis.__nxReact={react:R,"react-dom/client":C,"react/jsx-runtime":J};`, resolveDir: process.cwd(), sourcefile: "nx-react-runtime.ts" },
  bundle: true, platform: "browser", format: "iife", minify: true, define: { "process.env.NODE_ENV": '"production"' }, outfile: "public/nx-react-runtime.js",
});
