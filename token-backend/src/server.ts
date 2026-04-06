import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";

const REGISTRATION_TOKEN = "sgx-bootstrap-2026";
const HOMESERVER_URL = "https://matrix.simplego.dev";
const PORT = 3001;

const app = new Hono();

app.use("/*", cors());

app.get("/health", (c) => {
  return c.json({ status: "ok" });
});

app.post("/api/token", (c) => {
  return c.json({
    token: REGISTRATION_TOKEN,
    homeserver: HOMESERVER_URL,
  });
});

console.log(`Token backend listening on http://localhost:${PORT}`);

serve({ fetch: app.fetch, port: PORT });
