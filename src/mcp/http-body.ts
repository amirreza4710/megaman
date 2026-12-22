import type { IncomingMessage } from "node:http";

const MAX_REQUEST_BYTES = 64 * 1024;

export class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function parseBody(req: IncomingMessage): Promise<unknown> {
  const type = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json") throw new HttpError(415, "Expected application/json");
  if (Number(req.headers["content-length"]) > MAX_REQUEST_BYTES) {
    throw new HttpError(413, "Request exceeds 64 KiB");
  }
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_REQUEST_BYTES) throw new HttpError(413, "Request exceeds 64 KiB");
    chunks.push(buffer);
  }
  let body: unknown;
  try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new HttpError(400, "Invalid JSON"); }
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Expected a single JSON-RPC object");
  }
  return body;
}
