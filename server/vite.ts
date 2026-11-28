import { type Express } from "express";
import { createServer as createViteServer } from "vite";
import { type Server } from "http";
import viteConfig from "../vite.config";
import fs from "fs";
import path from "path";

const workspaceRoot = path.resolve(import.meta.dirname, "..");
const viteWatcherSourceRoots = [
  path.join(workspaceRoot, "client"),
  path.join(workspaceRoot, "attached_assets"),
  path.join(workspaceRoot, "shared"),
];

function shouldIgnoreViteWatcherPath(candidatePath: string) {
  const resolvedPath = path.resolve(candidatePath);
  if (resolvedPath.split(path.sep).includes("node_modules")) return true;

  return !viteWatcherSourceRoots.some(
    (root) =>
      resolvedPath === root ||
      resolvedPath.startsWith(`${root}${path.sep}`),
  );
}

export async function setupVite(server: Server, app: Express) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server, path: "/vite-hmr" },
    allowedHosts: true as const,
    watch: {
      // Watch only source roots. Dependency symlinks can resolve into Nix
      // store trees and cause Chokidar to recurse until the dev server OOMs.
      ignored: shouldIgnoreViteWatcherPath,
    },
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);

  app.use("/{*path}", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html",
      );

      // always reload the index.html file from disk incase it changes
      const template = await fs.promises.readFile(clientTemplate, "utf-8");
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({
        "Content-Type": "text/html",
        "Cache-Control": "no-store",
      }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}
