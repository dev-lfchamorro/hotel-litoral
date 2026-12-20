export type ContactStatus = "new" | "replied" | "archived";
export type ReplyChannel = "email" | "whatsapp";
export type RoomType =
  "single" | "duplo" | "triplo" | "quadruplo" | "quintuplo";
export type RoomStatus = "active" | "maintenance" | "inactive";
export type StayStatus =
  "reserved" | "checked_in" | "checked_out" | "cancelled";
export type StaySource = "direct" | "whatsapp" | "site" | "booking" | "other";

export interface Contact {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  status: ContactStatus;
  created_at: string;
  replied_at: string | null;
  admin_notes: string | null;
}

export interface ContactReply {
  id: number;
  contact_id: number;
  channel: ReplyChannel;
  subject: string | null;
  message: string;
  created_at: string;
}

export interface Room {
  id: number;
  number: string;
  type: RoomType;
  capacity: number;
  floor: number | null;
  nightly_rate: number;
  status: RoomStatus;
  notes: string | null;
}

export type RoomInput = Omit<Room, "id">;

export interface Stay {
  id: number;
  room_id: number;
  contact_id: number | null;
  guest_name: string;
  guest_email: string | null;
  guest_phone: string | null;
  guest_document: string | null;
  guests_count: number;
  check_in: string;
  check_out: string;
  status: StayStatus;
  source: StaySource;
  total_amount: number;
  amount_paid: number;
  notes: string | null;
  created_at: string;
  room?: Pick<Room, "id" | "number" | "type"> | null;
}

export type StayInput = Omit<Stay, "id" | "created_at" | "room">;

/** Situação de um quarto em uma data específica. */
export type RoomOccupancy = "free" | "arriving" | "occupied" | "maintenance";
