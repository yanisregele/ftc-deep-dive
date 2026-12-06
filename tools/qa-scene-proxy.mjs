/** Local, deliberately uncached QA transport. Never imported by the application.
 * node tools/qa-scene-proxy.mjs --target http://127.0.0.1:3101 --port 3103 \
 *   --latency 750 --kbps 128 --fail-once /game/bg/pollen.webp --fail-count 2
 * --kbps is KiB per second per asset response, not kilobits. HTML is immediate.
 */
import http from "node:http";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  const key = process.argv[index], value = process.argv[index + 1];
  if (!["--target", "--port", "--latency", "--kbps", "--fail-once", "--fail-count"].includes(key) || value === undefined) {
    throw new Error("Expected --target URL --port N --latency MS --kbps KiB/S [--fail-once /exact/path --fail-count N]");
  }
  args.set(key, value);
}
const target = new URL(args.get("--target") ?? process.env.QA_PROXY_TARGET ?? "http://127.0.0.1:3101");
const number = (flag, environment, fallback, min, max) => {
  const value = Number(args.get(flag) ?? process.env[environment] ?? fallback);
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`Invalid ${flag}`);
  return value;
};
const port = number("--port", "QA_PROXY_PORT", 3103, 1024, 65535);
const latencyMs = number("--latency", "QA_PROXY_LATENCY", 750, 0, 60_000);
const throughput = number("--kbps", "QA_PROXY_KBPS", 128, 1, 100_000);
const faultPath = args.get("--fail-once") ?? process.env.QA_PROXY_FAIL_ONCE ?? null;
const faultCount = number("--fail-count", "QA_PROXY_FAIL_COUNT", 1, 1, 1000);
if (target.protocol !== "http:" || target.hostname !== "127.0.0.1" || target.username || target.password) {
  throw new Error("QA target must be an HTTP URL on127.0.0.1 with no credentials");
}
if (Number(target.port || 80) === port || !Number.isInteger(port)) throw new Error("QA target and listen ports must differ");
if (faultPath && (!faultPath.startsWith("/") || faultPath.includes("?"))) throw new Error("--fail-once must be an exact pathname without a query");
if (!Number.isInteger(faultCount)) throw new Error("--fail-count must be an integer");

const requests = new Map();
let injectedFaults = 0;
const noCache = { "cache-control": "no-store, max-age=0", pragma: "no-cache", expires: "0" };
const hopByHop = new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade"]);
const pending = new Set();

const server = http.createServer(async (request, response) => {
  const incoming = new URL(request.url ?? "/", "http://127.0.0.1");
  const path = incoming.pathname;
  if (path === "/__qa/status") {
    response.writeHead(200, { "content-type": "application/json", ...noCache });
    response.end(JSON.stringify({
      target: target.origin, port, latencyMs, throughputKiBPerSecond: throughput,
      failOncePath: faultPath, faultCount, injectedFaults, faultsRemaining: faultPath ? Math.max(0, faultCount - injectedFaults) : 0,
      totalRequests: [...requests.values()].reduce((total, entry) => total + entry.requests, 0),
      paths: Object.fromEntries(requests),
    }, null, 2));
    return;
  }
  const entry = requests.get(path) ?? { requests: 0, statuses: {}, bytes: 0 };
  entry.requests++;
  requests.set(path, entry);
  const status = code => {
    entry.statuses[code] = (entry.statuses[code] ?? 0) + 1;
    console.log(JSON.stringify({ method: request.method, path, status: code, count: entry.requests }));
  };
  if (path === faultPath && injectedFaults < faultCount) {
    injectedFaults++;
    status(503);
    response.writeHead(503, { "content-type": "text/plain; charset=utf-8", ...noCache });
    response.end("Deliberate local QA fault. Retry this resource to recover.");
    return;
  }
  const controller = new AbortController();
  let upstream;
  const stop = () => { controller.abort(); upstream?.destroy(); };
  request.once("aborted", stop);
  response.once("close", stop);
  pending.add(stop);
  try {
    const headers = { ...request.headers, host: target.host, "accept-encoding": "identity" };
    for (const header of Object.keys(headers)) {
      if (hopByHop.has(header) || ["if-none-match", "if-modified-since", "if-range", "range"].includes(header)) delete headers[header];
    }
    const upstreamResponse = await new Promise((resolve, reject) => {
      upstream = http.request(new URL(request.url ?? "/", target), { method: request.method, headers, signal: controller.signal }, resolve);
      upstream.on("error", reject);
      request.pipe(upstream);
    });
    const code = upstreamResponse.statusCode ?? 502;
    const asset = path.startsWith("/_next/") || path.startsWith("/game/");
    if (asset && latencyMs) await delay(latencyMs, undefined, { signal: controller.signal });
    if (controller.signal.aborted) return;
    const forwarded = { ...upstreamResponse.headers, ...noCache };
    for (const header of Object.keys(forwarded)) if (hopByHop.has(header) || header === "etag" || header === "last-modified") delete forwarded[header];
    status(code);
    response.writeHead(code, forwarded);
    for await (const chunk of upstreamResponse) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      if (!asset) {
        entry.bytes += buffer.length;
        if (!response.write(buffer)) await once(response, "drain", { signal: controller.signal });
        continue;
      }
      // Small slices retain backpressure and bound both memory and write bursts.
      for (let offset = 0; offset < buffer.length; offset += 4096) {
        const slice = buffer.subarray(offset, Math.min(buffer.length, offset + 4096));
        entry.bytes += slice.length;
        if (!response.write(slice)) await once(response, "drain", { signal: controller.signal });
        await delay(slice.length / (throughput * 1024) * 1000, undefined, { signal: controller.signal });
      }
    }
    response.end();
  } catch (error) {
    if (!controller.signal.aborted) {
      if (!response.headersSent) {
        status(502); response.writeHead(502, { "content-type": "text/plain", ...noCache });
        response.end("Local QA upstream unavailable.");
      } else response.destroy();
      // No URLs/headers/error dumps: only the bounded method/path/status record.
    }
  } finally {
    pending.delete(stop);
    request.removeListener("aborted", stop);
    response.removeListener("close", stop);
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(JSON.stringify({ listening: `http://127.0.0.1:${port}`, target: target.origin, latencyMs, throughputKiBPerSecond: throughput, failOncePath: faultPath, faultCount }));
});
function close() {
  pending.forEach(stop => stop());
  server.close(() => process.exit(0));
  server.closeAllConnections();
}
process.once("SIGINT", close);
process.once("SIGTERM", close);
