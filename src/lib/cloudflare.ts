import { getCloudflareContext } from "@opennextjs/cloudflare";

/** The parts of the Workers request context this app uses (D100). */
type WorkerContext = {
  env: {
    ASSETS: { fetch(url: URL): Promise<Response> };
    HYPERDRIVE?: { connectionString: string };
  };
  ctx: object;
};

/** Only call this inside a request, from a file that only the Cloudflare build uses. */
export function workerContext(): WorkerContext {
  return getCloudflareContext() as unknown as WorkerContext;
}
