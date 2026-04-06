import { createClient, type MatrixClient } from "matrix-js-sdk";

export function createMinimalClient(homeserverUrl: string): MatrixClient {
  return createClient({ baseUrl: homeserverUrl });
}
