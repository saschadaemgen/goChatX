<script lang="ts">
  import { CONFIG } from "../config/defaults";
  import { registerWithFetch } from "../matrix/registration";
  import { joinRoom, sendMessage } from "../matrix/room";

  type Mode = "unencrypted" | "encrypted";

  let status = $state("Ready");
  let result = $state("");
  let mode = $state<Mode>("encrypted");
  let running = $state(false);

  async function fetchToken(): Promise<{ token: string; homeserver: string }> {
    const response = await fetch(`${CONFIG.tokenBackendUrl}/api/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origin: window.location.origin }),
    });
    if (!response.ok) {
      throw new Error(`Token backend error: ${response.status}`);
    }
    return response.json();
  }

  async function runUnencrypted(): Promise<void> {
    const timings: Record<string, number> = {};
    const startTotal = performance.now();
    let startStep = performance.now();

    status = "Fetching token...";
    const { token, homeserver } = await fetchToken();
    timings["Token fetch"] = performance.now() - startStep;

    status = "Registering (fetch)...";
    startStep = performance.now();
    const reg = await registerWithFetch(homeserver, token);
    timings["Registration"] = performance.now() - startStep;

    status = "Joining support room...";
    startStep = performance.now();
    const { roomId } = await joinRoom(homeserver, reg.accessToken, CONFIG.roomAlias);
    timings["Room join"] = performance.now() - startStep;

    status = "Sending message...";
    startStep = performance.now();
    const { eventId } = await sendMessage(
      homeserver,
      reg.accessToken,
      roomId,
      `Hello from SGX Widget! (unencrypted, ${new Date().toISOString()})`,
    );
    timings["Message send"] = performance.now() - startStep;

    timings["Total"] = performance.now() - startTotal;
    status = "Done!";

    const timingLines = Object.entries(timings)
      .map(([k, v]) => `  ${k}: ${Math.round(v)}ms`)
      .join("\n");

    result = [
      `Mode: unencrypted (fetch only)`,
      `User ID: ${reg.userId}`,
      `Device ID: ${reg.deviceId}`,
      `Room ID: ${roomId}`,
      `Event ID: ${eventId}`,
      ``,
      `Timings:`,
      timingLines,
    ].join("\n");
  }

  async function runEncrypted(): Promise<void> {
    const timings: Record<string, number> = {};
    const startTotal = performance.now();
    let startStep = performance.now();

    // Phase A: fetch-based registration (fast, no SDK)
    status = "Fetching token...";
    const { token, homeserver } = await fetchToken();
    timings["Token fetch"] = performance.now() - startStep;

    status = "Registering (fetch)...";
    startStep = performance.now();
    const reg = await registerWithFetch(homeserver, token);
    timings["Registration"] = performance.now() - startStep;

    // Phase B: lazy-load SDK + WASM, init crypto
    status = "Loading encryption (SDK + WASM)...";
    startStep = performance.now();
    const { createEncryptedClient } = await import("../matrix/crypto-client");
    timings["SDK + WASM import"] = performance.now() - startStep;

    status = "Initializing crypto + sync...";
    startStep = performance.now();
    const client = await createEncryptedClient({
      homeserverUrl: homeserver,
      userId: reg.userId,
      accessToken: reg.accessToken,
      deviceId: reg.deviceId,
    });
    timings["Crypto init + sync"] = performance.now() - startStep;

    // Create encrypted room and send message
    status = "Creating encrypted room...";
    startStep = performance.now();
    const { createEncryptedRoom, sendEncryptedMessage } = await import(
      "../matrix/encrypted-room"
    );
    const roomId = await createEncryptedRoom(client, CONFIG.operatorUserId);
    timings["Room create"] = performance.now() - startStep;

    status = "Sending encrypted message...";
    startStep = performance.now();
    const eventId = await sendEncryptedMessage(
      client,
      roomId,
      `Hello from SGX Widget! (E2E encrypted, ${new Date().toISOString()})`,
    );
    timings["Encrypted send"] = performance.now() - startStep;

    timings["Total"] = performance.now() - startTotal;
    status = "Done! Check Element for the encrypted message.";

    // Stop sync to clean up
    client.stopClient();

    const timingLines = Object.entries(timings)
      .map(([k, v]) => `  ${k}: ${Math.round(v)}ms`)
      .join("\n");

    result = [
      `Mode: E2E encrypted (SDK + WASM)`,
      `User ID: ${reg.userId}`,
      `Device ID: ${reg.deviceId}`,
      `Room ID: ${roomId}`,
      `Event ID: ${eventId}`,
      ``,
      `Timings:`,
      timingLines,
    ].join("\n");
  }

  async function runFlow(): Promise<void> {
    if (running) return;
    running = true;
    result = "";

    try {
      if (mode === "unencrypted") {
        await runUnencrypted();
      } else {
        await runEncrypted();
      }
    } catch (err) {
      status = "Error!";
      result = err instanceof Error ? `${err.message}\n\n${err.stack}` : String(err);
      console.error("[flow] Error:", err);
    } finally {
      running = false;
    }
  }
</script>

<div>
  <h2>SGX Chat - Step 2: E2E Encryption PoC</h2>

  <div>
    <label>
      <input type="radio" bind:group={mode} value="unencrypted" /> Unencrypted (fetch only)
    </label>
    <label>
      <input type="radio" bind:group={mode} value="encrypted" /> E2E Encrypted (SDK + WASM)
    </label>
  </div>

  <button onclick={runFlow} disabled={running}>
    {running ? "Running..." : "Register & Send Test Message"}
  </button>

  <p>Status: {status}</p>

  {#if result}
    <pre>{result}</pre>
  {/if}
</div>
