import { EventEmitter } from "events";

export interface InboxRealtimeEvent {
  type: "message_created" | "message_status_updated" | "conversation_updated";
  clinicId: string;
  conversationId: string;
  timestamp: string;
}

const globalForRealtime = globalThis as unknown as {
  __clinicInboxEmitter?: EventEmitter;
};

function getEmitter(): EventEmitter {
  if (!globalForRealtime.__clinicInboxEmitter) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalForRealtime.__clinicInboxEmitter = emitter;
  }
  return globalForRealtime.__clinicInboxEmitter;
}

export function emitInboxEvent(event: InboxRealtimeEvent): void {
  const emitter = getEmitter();
  emitter.emit(`clinic:${event.clinicId}`, event);
}

export function subscribeClinicInbox(
  clinicId: string,
  handler: (event: InboxRealtimeEvent) => void
): () => void {
  const emitter = getEmitter();
  const channel = `clinic:${clinicId}`;
  emitter.on(channel, handler);
  return () => {
    emitter.off(channel, handler);
  };
}
