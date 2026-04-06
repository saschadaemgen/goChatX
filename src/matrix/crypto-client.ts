// Lazy-loaded module - only imported when E2E encryption is needed.
// Triggers download of matrix-js-sdk (~44 KB gz) + WASM binary (~1.9 MB gz).

import type { MatrixClient } from "matrix-js-sdk";

interface CryptoClientParams {
  homeserverUrl: string;
  userId: string;
  accessToken: string;
  deviceId: string;
}

export async function createEncryptedClient(
  params: CryptoClientParams,
): Promise<MatrixClient> {
  const { createClient, ClientEvent, SyncState } = await import(
    "matrix-js-sdk"
  );

  const client = createClient({
    baseUrl: params.homeserverUrl,
    userId: params.userId,
    accessToken: params.accessToken,
    deviceId: params.deviceId,
  });

  // Each ephemeral visitor gets a unique crypto store so keys never collide.
  // Use userId as suffix (already unique per registration).
  const dbPrefix = `sgx-crypto-${params.userId}`;
  await client.initRustCrypto({ cryptoDatabasePrefix: dbPrefix });

  // Start minimal sync (required for key exchange)
  await client.startClient({ initialSyncLimit: 0 });

  // Wait for initial sync to complete
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Sync timeout after 30s"));
    }, 30_000);

    const onSync = (state: string): void => {
      if (state === SyncState.Prepared || state === SyncState.Syncing) {
        clearTimeout(timeout);
        client.removeListener(ClientEvent.Sync, onSync);
        resolve();
      } else if (state === SyncState.Error) {
        clearTimeout(timeout);
        client.removeListener(ClientEvent.Sync, onSync);
        reject(new Error("Sync failed"));
      }
    };

    client.on(ClientEvent.Sync, onSync);
  });

  console.log("[crypto-client] Sync ready, crypto initialized");
  return client;
}
