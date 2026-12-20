import { Room, RoomOccupancy, Stay } from "../types";
import { addDays } from "./format";

const isActiveStay = (stay: Stay) =>
  stay.status === "reserved" || stay.status === "checked_in";

/** A hospedagem ocupa a noite que começa em `day`. */
export const coversNight = (stay: Stay, day: string) =>
  stay.check_in <= day && day < stay.check_out;

/** Situação atual de cada quarto. */
export const roomOccupancy = (
  room: Room,
  stays: Stay[],
  today: string,
): { state: RoomOccupancy; stay?: Stay } => {
  if (room.status !== "active") return { state: "maintenance" };

  const hosted = stays.find(
    (s) => s.room_id === room.id && s.status === "checked_in",
  );
  if (hosted) return { state: "occupied", stay: hosted };

  const reserved = stays.find(
    (s) =>
      s.room_id === room.id && s.status === "reserved" && coversNight(s, today),
  );
  if (reserved) return { state: "arriving", stay: reserved };

  return { state: "free" };
};

/** Taxa de ocupação por noite (quartos ocupados / quartos ativos). */
export const occupancySeries = (
  rooms: Room[],
  stays: Stay[],
  from: string,
  days: number,
) => {
  const activeRooms = rooms.filter((r) => r.status === "active").length;
  const counted = stays.filter((s) => s.status !== "cancelled");

  return Array.from({ length: days }, (_, i) => {
    const day = addDays(from, i);
    const occupied = new Set(
      counted.filter((s) => coversNight(s, day)).map((s) => s.room_id),
    ).size;
    return {
      day,
      occupied,
      rate: activeRooms ? Math.min(1, occupied / activeRooms) : 0,
    };
  });
};

export { isActiveStay };
