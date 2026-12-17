import type { RoomBuilder, RoomId } from "../room";
import { cocoaRoom } from "./cocoa";
import { mailRoom } from "./mail";
import { weighRoom } from "./weigh";
import { wrappingRoom } from "./wrapping";

/** The first release: Shift 1, then the weigh station, in order. */
export const ROOMS: readonly { id: RoomId; build: RoomBuilder }[] = [
  { id: "mail", build: mailRoom },
  { id: "wrapping", build: wrappingRoom },
  { id: "cocoa", build: cocoaRoom },
  { id: "weigh", build: weighRoom },
];

export const roomIndex = (id: RoomId | undefined) => Math.max(0, ROOMS.findIndex((r) => r.id === id));
