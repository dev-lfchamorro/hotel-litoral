import { supabase } from "../../config/supabase";
import {
  Contact,
  ContactReply,
  ContactStatus,
  ReplyChannel,
  Room,
  RoomInput,
  Stay,
  StayInput,
} from "../types";

const unwrap = <T>({ data, error }: { data: T | null; error: any }): T => {
  if (error) throw new Error(friendlyError(error));
  return data as T;
};

const friendlyError = (error: { code?: string; message?: string }) => {
  if (error.code === "23P01") {
    return "Este quarto já tem uma reserva ativa nessas datas.";
  }
  if (error.code === "23505") return "Já existe um registro com esse valor.";
  if (error.code === "23503") {
    return "Não é possível remover: existem registros vinculados.";
  }
  if (error.code === "42501") return "Sem permissão para esta ação.";
  return error.message || "Erro inesperado";
};

// ------------------------------- Contatos -------------------------------
export const listContacts = async () =>
  unwrap<Contact[]>(
    await supabase
      .from("contact")
      .select("*")
      .order("created_at", { ascending: false }),
  );

export const updateContactStatus = async (id: number, status: ContactStatus) =>
  unwrap(
    await supabase
      .from("contact")
      .update({
        status,
        ...(status === "replied"
          ? { replied_at: new Date().toISOString() }
          : {}),
      })
      .eq("id", id),
  );

export const updateContactNotes = async (id: number, admin_notes: string) =>
  unwrap(await supabase.from("contact").update({ admin_notes }).eq("id", id));

export const deleteContact = async (id: number) =>
  unwrap(await supabase.from("contact").delete().eq("id", id));

export const listContactReplies = async (contactId: number) =>
  unwrap<ContactReply[]>(
    await supabase
      .from("contact_replies")
      .select("*")
      .eq("contact_id", contactId)
      .order("created_at", { ascending: false }),
  );

/** Registra uma resposta feita fora do sistema (WhatsApp ou cliente de e-mail). */
export const logContactReply = async (
  contactId: number,
  channel: ReplyChannel,
  message: string,
  subject?: string,
) => {
  unwrap(
    await supabase.from("contact_replies").insert({
      contact_id: contactId,
      channel,
      message,
      subject: subject || null,
    }),
  );
  await updateContactStatus(contactId, "replied");
};

export const isEmailSenderEnabled =
  process.env.REACT_APP_EMAIL_SENDER_ENABLED === "true";

/** Envia o e-mail pela Edge Function `send-contact-reply` (Resend). */
export const sendContactEmail = async (
  contactId: number,
  subject: string,
  message: string,
) => {
  const { error } = await supabase.functions.invoke("send-contact-reply", {
    body: { contactId, subject, message },
  });
  if (error) throw new Error("Não foi possível enviar o e-mail.");
};

// -------------------------------- Quartos --------------------------------
export const listRooms = async () =>
  unwrap<Room[]>(
    await supabase
      .from("rooms")
      .select("*")
      .order("number", { ascending: true }),
  );

export const saveRoom = async (room: RoomInput, id?: number) =>
  unwrap(
    id
      ? await supabase.from("rooms").update(room).eq("id", id)
      : await supabase.from("rooms").insert(room),
  );

export const deleteRoom = async (id: number) =>
  unwrap(await supabase.from("rooms").delete().eq("id", id));

// ------------------------------ Hospedagens ------------------------------
const staySelect = "*, room:rooms(id, number, type)";

/** Hospedagens que tocam o intervalo [from, to). */
export const listStaysBetween = async (from: string, to: string) =>
  unwrap<Stay[]>(
    await supabase
      .from("stays")
      .select(staySelect)
      .lt("check_in", to)
      .gt("check_out", from)
      .order("check_in", { ascending: true }),
  );

export const listStays = async (limit = 500) =>
  unwrap<Stay[]>(
    await supabase
      .from("stays")
      .select(staySelect)
      .order("check_in", { ascending: false })
      .limit(limit),
  );

export const saveStay = async (stay: StayInput, id?: number) =>
  unwrap(
    id
      ? await supabase.from("stays").update(stay).eq("id", id)
      : await supabase.from("stays").insert(stay),
  );

export const updateStayStatus = async (id: number, status: Stay["status"]) =>
  unwrap(await supabase.from("stays").update({ status }).eq("id", id));

export const deleteStay = async (id: number) =>
  unwrap(await supabase.from("stays").delete().eq("id", id));
