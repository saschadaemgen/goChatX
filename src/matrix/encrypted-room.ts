import type { MatrixClient } from "matrix-js-sdk";

export async function createEncryptedRoom(
  client: MatrixClient,
  operatorUserId: string,
): Promise<string> {
  console.log("[encrypted-room] Creating encrypted room, inviting:", operatorUserId);

  const { Preset, Visibility } = await import("matrix-js-sdk");

  const result = await client.createRoom({
    name: "Support Chat",
    invite: [operatorUserId],
    initial_state: [
      {
        type: "m.room.encryption",
        state_key: "",
        content: {
          algorithm: "m.megolm.v1.aes-sha2",
        },
      },
    ],
    is_direct: true,
    preset: Preset.TrustedPrivateChat,
    visibility: Visibility.Private,
  });

  console.log("[encrypted-room] Room created:", result.room_id);
  return result.room_id;
}

export async function sendEncryptedMessage(
  client: MatrixClient,
  roomId: string,
  message: string,
): Promise<string> {
  console.log("[encrypted-room] Sending encrypted message to:", roomId);

  const result = await client.sendTextMessage(roomId, message);
  console.log("[encrypted-room] Sent, event ID:", result.event_id);
  return result.event_id;
}
