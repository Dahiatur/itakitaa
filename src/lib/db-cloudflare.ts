import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { workerContext } from "@/lib/cloudflare";
import { runtimeDatabaseUrl } from "@/lib/database-url";

/**
 * The database client on Cloudflare Workers. The Cloudflare build uses this file
 * in place of `db.ts` (next.config.js, D100).
 *
 * A Worker may not use a connection opened by another request, so each request
 * gets its own client, keyed on its execution context. The connections close
 * when the request ends.
 */
const clients = new WeakMap<object, PrismaClient>();

/**
 * A Worker may hold six open connections per request. Four leaves room for
 * email and error reporting. It must stay above one: a query outside a
 * transaction would otherwise wait forever for the transaction to finish.
 */
const MAX_CONNECTIONS = 4;

const buildContext: Pick<ReturnType<typeof workerContext>, "ctx"> & {
  env: { HYPERDRIVE?: { connectionString: string } };
} = { env: {}, ctx: {} };

/** `next build` prerenders the "not found" page in Node, outside any request. */
function currentContext() {
  return process.env.NEXT_PHASE === "phase-production-build" ? buildContext : workerContext();
}

function clientForRequest(): PrismaClient {
  const { env, ctx } = currentContext();
  const existing = clients.get(ctx);
  if (existing) return existing;

  const client = new PrismaClient({
    adapter: new PrismaPg({
      connectionString:
        env.HYPERDRIVE?.connectionString ?? runtimeDatabaseUrl(process.env.DATABASE_URL, true),
      max: MAX_CONNECTIONS,
      connectionTimeoutMillis: 15_000,
    }),
    log: ["error"],
  });
  clients.set(ctx, client);
  return client;
}

/** Looks like one shared client; every use goes to the current request's. */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = clientForRequest();
    const value: unknown = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
