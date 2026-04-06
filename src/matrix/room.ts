interface JoinResult {
  roomId: string;
}

interface SendResult {
  eventId: string;
}

// Join a room by alias using direct fetch
export async function joinRoom(
  homeserver: string,
  accessToken: string,
  roomAlias: string,
): Promise<JoinResult> {
  const encodedAlias = encodeURIComponent(roomAlias);
  const url = `${homeserver}/_matrix/client/v3/join/${encodedAlias}`;

  console.log("[room] Joining room:", roomAlias);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({}),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Join failed: ${response.status} - ${errorBody}`);
  }

  const result = await response.json();
  console.log("[room] Joined room:", result.room_id);

  return { roomId: result.room_id };
}

// Send a text message using direct fetch
export async function sendMessage(
  homeserver: string,
  accessToken: string,
  roomId: string,
  body: string,
): Promise<SendResult> {
  const txnId = `sgx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const encodedRoomId = encodeURIComponent(roomId);
  const url = `${homeserver}/_matrix/client/v3/rooms/${encodedRoomId}/send/m.room.message/${txnId}`;

  console.log("[room] Sending message to:", roomId);

  const response = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      msgtype: "m.text",
      body,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();

    // Handle rate limiting with retry
    if (response.status === 429) {
      const retryData = JSON.parse(errorBody);
      const retryMs = retryData.retry_after_ms ?? 3000;
      console.log(`[room] Rate limited, retrying in ${retryMs}ms`);
      await new Promise((resolve) => setTimeout(resolve, retryMs));
      return sendMessage(homeserver, accessToken, roomId, body);
    }

    throw new Error(`Send failed: ${response.status} - ${errorBody}`);
  }

  const result = await response.json();
  console.log("[room] Message sent, event ID:", result.event_id);

  return { eventId: result.event_id };
}
