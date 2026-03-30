import type { Room } from "./npat";

type Listener = (room: Room) => void;

const listenersByRoom = new Map<string, Set<Listener>>();

export function subscribeRoom(code: string, listener: Listener) {
  const key = code.toUpperCase();
  const listeners = listenersByRoom.get(key) ?? new Set<Listener>();
  listeners.add(listener);
  listenersByRoom.set(key, listeners);

  return () => {
    const current = listenersByRoom.get(key);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      listenersByRoom.delete(key);
    }
  };
}

export function publishRoom(room: Room) {
  const key = room.code.toUpperCase();
  const listeners = listenersByRoom.get(key);
  if (!listeners) return;

  for (const listener of listeners) {
    listener(room);
  }
}
