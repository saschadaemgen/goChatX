import type { MatrixClient, MatrixEvent, Room } from "matrix-js-sdk";
import { RoomEvent } from "matrix-js-sdk";

export interface MessageHandler {
  onMessage: (text: string, sender: string) => void;
  onTyping: (isTyping: boolean, userId: string) => void;
  onReceipt: () => void;
}

export function setupSyncHandler(
  client: MatrixClient,
  roomId: string,
  ownUserId: string,
  handlers: MessageHandler,
): void {
  const connectionTime = Date.now();

  // Incoming messages via Room.timeline
  client.on(
    RoomEvent.Timeline,
    (
      event: MatrixEvent,
      room: Room | undefined,
      _toStartOfTimeline: boolean | undefined,
    ) => {
      // Debug: log every timeline event
      console.log("[sync-handler] Room.timeline event:", {
        type: event.getType(),
        sender: event.getSender(),
        roomId: room?.roomId ?? "(no room)",
        targetRoomId: roomId,
        eventRoomId: event.getRoomId(),
        ts: event.getTs(),
        connectionTime,
        content: event.getContent(),
        isDecrypted: event.isDecryptionFailure?.() === false,
        decryptionError: event.isDecryptionFailure?.(),
      });

      // Match by event's own roomId (room param can be undefined for encrypted)
      const eventRoomId = room?.roomId ?? event.getRoomId();
      if (eventRoomId !== roomId) return;

      if (event.getType() !== "m.room.message") return;
      if (event.getSender() === ownUserId) return;
      if (event.getTs() < connectionTime) return;

      const content = event.getContent();
      console.log("[sync-handler] Incoming message passed all filters:", content);

      if (content.msgtype === "m.text" && content.body) {
        handlers.onMessage(content.body, event.getSender() ?? "unknown");
      }
    },
  );

  // Also listen for decrypted events (e2e messages arrive encrypted first,
  // then a separate Event.Decrypted fires after decryption completes)
  client.on(
    "Event.decrypted" as Parameters<typeof client.on>[0],
    (event: MatrixEvent) => {
      console.log("[sync-handler] Event.decrypted:", {
        type: event.getType(),
        sender: event.getSender(),
        roomId: event.getRoomId(),
        content: event.getContent(),
      });

      if (event.getRoomId() !== roomId) return;
      if (event.getType() !== "m.room.message") return;
      if (event.getSender() === ownUserId) return;
      if (event.getTs() < connectionTime) return;

      const content = event.getContent();
      if (content.msgtype === "m.text" && content.body) {
        console.log("[sync-handler] Decrypted message for UI:", content.body);
        handlers.onMessage(content.body, event.getSender() ?? "unknown");
      }
    },
  );

  // Typing indicators
  client.on(
    "RoomMember.typing" as Parameters<typeof client.on>[0],
    (_event: unknown, member: Record<string, unknown>) => {
      const m = member as { roomId: string; userId: string; typing: boolean };
      if (m.roomId !== roomId) return;
      if (m.userId === ownUserId) return;
      handlers.onTyping(m.typing, m.userId);
    },
  );

  // Read receipts
  client.on(RoomEvent.Receipt, (_event: MatrixEvent, room: Room) => {
    if (room?.roomId !== roomId) return;
    handlers.onReceipt();
  });
}
