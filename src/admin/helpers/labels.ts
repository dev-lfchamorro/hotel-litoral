import {
  ContactStatus,
  RoomOccupancy,
  RoomStatus,
  RoomType,
  StaySource,
  StayStatus,
} from "../types";

export const contactStatusLabel: Record<ContactStatus, string> = {
  new: "Novo",
  replied: "Respondido",
  archived: "Arquivado",
};

export const roomTypeLabel: Record<RoomType, string> = {
  single: "Single",
  duplo: "Duplo",
  triplo: "Triplo",
  quadruplo: "Quádruplo",
  quintuplo: "Quíntuplo",
};

export const roomTypeCapacity: Record<RoomType, number> = {
  single: 1,
  duplo: 2,
  triplo: 3,
  quadruplo: 4,
  quintuplo: 5,
};

export const roomStatusLabel: Record<RoomStatus, string> = {
  active: "Ativo",
  maintenance: "Manutenção",
  inactive: "Inativo",
};

export const stayStatusLabel: Record<StayStatus, string> = {
  reserved: "Reservado",
  checked_in: "Hospedado",
  checked_out: "Finalizado",
  cancelled: "Cancelado",
};

export const staySourceLabel: Record<StaySource, string> = {
  direct: "Recepção",
  whatsapp: "WhatsApp",
  site: "Site",
  booking: "Booking/OTA",
  other: "Outro",
};

export const occupancyLabel: Record<RoomOccupancy, string> = {
  free: "Livre",
  arriving: "Chegada hoje",
  occupied: "Ocupado",
  maintenance: "Manutenção",
};
