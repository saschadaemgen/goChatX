// ============================================================
// Variant A: Direct fetch() - no matrix-js-sdk dependency
// ============================================================

interface RegistrationResult {
  userId: string;
  accessToken: string;
  deviceId: string;
}

interface UiaaResponse {
  session: string;
  flows: Array<{ stages: string[] }>;
  params?: Record<string, unknown>;
}

function generateUsername(): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const random = Array.from(crypto.getRandomValues(new Uint8Array(2)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `sgx_visitor_${timestamp}_${random}`;
}

function generatePassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function registerWithFetch(
  homeserver: string,
  token: string,
  displayName?: string,
): Promise<RegistrationResult> {
  const username = generateUsername();
  const password = generatePassword();
  const registerUrl = `${homeserver}/_matrix/client/v3/register`;

  console.log("[registration] Starting UIAA flow for:", username);

  // Step 1: Initial request to get session and available flows
  const initResponse = await fetch(registerUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  console.log("[registration] Init response status:", initResponse.status);

  // 401 is expected - it returns the UIAA session info
  if (initResponse.status !== 401) {
    // Some servers might accept registration directly (unlikely with token required)
    if (initResponse.ok) {
      const data = await initResponse.json();
      console.log("[registration] Direct registration succeeded (no UIAA)");
      return {
        userId: data.user_id,
        accessToken: data.access_token,
        deviceId: data.device_id,
      };
    }
    const errorBody = await initResponse.text();
    throw new Error(
      `Unexpected registration response: ${initResponse.status} - ${errorBody}`,
    );
  }

  const uiaa: UiaaResponse = await initResponse.json();
  console.log("[registration] UIAA session:", uiaa.session);
  console.log("[registration] UIAA flows:", JSON.stringify(uiaa.flows));

  // Determine the auth flow
  const hasTokenOnlyFlow = uiaa.flows.some(
    (f) =>
      f.stages.length === 1 && f.stages[0] === "m.login.registration_token",
  );
  const hasDummyThenTokenFlow = uiaa.flows.some(
    (f) =>
      f.stages.length === 2 &&
      f.stages.includes("m.login.dummy") &&
      f.stages.includes("m.login.registration_token"),
  );

  console.log(
    "[registration] Token-only flow:",
    hasTokenOnlyFlow,
    "Dummy+Token flow:",
    hasDummyThenTokenFlow,
  );

  // If dummy auth is required first, complete it
  if (hasDummyThenTokenFlow && !hasTokenOnlyFlow) {
    console.log("[registration] Completing dummy auth stage first");
    const dummyResponse = await fetch(registerUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        password,
        auth: {
          type: "m.login.dummy",
          session: uiaa.session,
        },
      }),
    });

    if (dummyResponse.status !== 401) {
      if (dummyResponse.ok) {
        const data = await dummyResponse.json();
        return {
          userId: data.user_id,
          accessToken: data.access_token,
          deviceId: data.device_id,
        };
      }
      const errorBody = await dummyResponse.text();
      throw new Error(
        `Dummy auth failed: ${dummyResponse.status} - ${errorBody}`,
      );
    }
    console.log("[registration] Dummy auth completed, proceeding with token");
  }

  // Step 2: Complete registration with token
  const tokenResponse = await fetch(registerUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      password,
      auth: {
        type: "m.login.registration_token",
        token,
        session: uiaa.session,
      },
      inhibit_login: false,
    }),
  });

  console.log("[registration] Token auth response:", tokenResponse.status);

  if (!tokenResponse.ok) {
    const errorBody = await tokenResponse.text();
    throw new Error(
      `Token registration failed: ${tokenResponse.status} - ${errorBody}`,
    );
  }

  const result = await tokenResponse.json();
  console.log("[registration] Registered successfully:", result.user_id);

  // Set display name if provided
  if (displayName) {
    try {
      await fetch(
        `${homeserver}/_matrix/client/v3/profile/${encodeURIComponent(result.user_id)}/displayname`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${result.access_token}`,
          },
          body: JSON.stringify({ displayname: displayName }),
        },
      );
      console.log("[registration] Display name set:", displayName);
    } catch (err) {
      console.warn("[registration] Failed to set display name:", err);
    }
  }

  return {
    userId: result.user_id,
    accessToken: result.access_token,
    deviceId: result.device_id,
  };
}

// ============================================================
// Variant B: Via matrix-js-sdk
// ============================================================

export async function registerWithSdk(
  homeserver: string,
  token: string,
): Promise<RegistrationResult> {
  const { createClient } = await import("matrix-js-sdk");

  const username = generateUsername();
  const password = generatePassword();

  console.log("[registration-sdk] Starting registration for:", username);

  const client = createClient({ baseUrl: homeserver });

  // Step 1: Initial register to get UIAA session
  let session: string;
  try {
    await client.registerRequest({ username, password });
    // If this succeeds without UIAA, unlikely but handle it
    throw new Error("Unexpected: registration succeeded without UIAA");
  } catch (err: unknown) {
    const error = err as { data?: UiaaResponse; httpStatus?: number };
    if (error.httpStatus === 401 && error.data?.session) {
      session = error.data.session;
      console.log("[registration-sdk] UIAA session:", session);
      console.log(
        "[registration-sdk] Flows:",
        JSON.stringify(error.data.flows),
      );
    } else {
      throw err;
    }
  }

  // Step 2: Register with token auth
  const result = await client.registerRequest({
    username,
    password,
    auth: {
      type: "m.login.registration_token",
      token,
      session: session!,
    },
    inhibit_login: false,
  });

  console.log("[registration-sdk] Registered:", result.user_id);

  return {
    userId: result.user_id,
    accessToken: result.access_token,
    deviceId: result.device_id,
  };
}
