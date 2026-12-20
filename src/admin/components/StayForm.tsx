import React, { useMemo, useState } from "react";
import {
  addDays,
  formatCurrency,
  nightsBetween,
  todayISO,
} from "../helpers/format";
import {
  roomTypeLabel,
  staySourceLabel,
  stayStatusLabel,
} from "../helpers/labels";
import { saveStay } from "../services/api";
import {
  Contact,
  Room,
  Stay,
  StayInput,
  StaySource,
  StayStatus,
} from "../types";
import Modal from "./Modal";

type StayFormProps = {
  rooms: Room[];
  stays: Stay[];
  stay?: Stay | null;
  fromContact?: Contact | null;
  onClose: () => void;
  onSaved: () => void;
};

const overlaps = (
  a: { check_in: string; check_out: string },
  from: string,
  to: string,
) => a.check_in < to && from < a.check_out;

const StayForm: React.FC<StayFormProps> = ({
  rooms,
  stays,
  stay,
  fromContact,
  onClose,
  onSaved,
}) => {
  const today = todayISO();
  const [form, setForm] = useState<StayInput>(() => ({
    room_id: stay?.room_id ?? 0,
    contact_id: stay?.contact_id ?? fromContact?.id ?? null,
    guest_name: stay?.guest_name ?? fromContact?.name ?? "",
    guest_email: stay?.guest_email ?? fromContact?.email ?? "",
    guest_phone: stay?.guest_phone ?? fromContact?.phone ?? "",
    guest_document: stay?.guest_document ?? "",
    guests_count: stay?.guests_count ?? 1,
    check_in: stay?.check_in ?? today,
    check_out: stay?.check_out ?? addDays(today, 1),
    status: stay?.status ?? "reserved",
    source: stay?.source ?? (fromContact ? "site" : "direct"),
    total_amount: stay?.total_amount ?? 0,
    amount_paid: stay?.amount_paid ?? 0,
    notes: stay?.notes ?? "",
  }));
  const [totalTouched, setTotalTouched] = useState(Boolean(stay));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const nights = nightsBetween(form.check_in, form.check_out);
  const validDates = form.check_out > form.check_in;

  /** Quartos ocupados no período escolhido (ignorando a própria reserva). */
  const busyRoomIds = useMemo(() => {
    if (!validDates) return new Set<number>();
    return new Set(
      stays
        .filter(
          (s) =>
            s.id !== stay?.id &&
            (s.status === "reserved" || s.status === "checked_in") &&
            overlaps(s, form.check_in, form.check_out),
        )
        .map((s) => s.room_id),
    );
  }, [stays, stay?.id, form.check_in, form.check_out, validDates]);

  const selectableRooms = rooms.filter(
    (r) => r.status === "active" || r.id === stay?.room_id,
  );
  const selectedRoom = rooms.find((r) => r.id === form.room_id);
  const suggestedTotal = selectedRoom
    ? nights * Number(selectedRoom.nightly_rate)
    : 0;
  const total = totalTouched ? form.total_amount : suggestedTotal;

  const set = <K extends keyof StayInput>(key: K, value: StayInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.room_id) return setError("Selecione um quarto.");
    if (!validDates) return setError("A saída deve ser depois da entrada.");
    if (
      busyRoomIds.has(form.room_id) &&
      form.status !== "cancelled" &&
      form.status !== "checked_out"
    ) {
      return setError("Este quarto já está reservado nessas datas.");
    }
    if (selectedRoom && form.guests_count > selectedRoom.capacity) {
      return setError(
        `O quarto ${selectedRoom.number} comporta até ${selectedRoom.capacity} hóspede(s).`,
      );
    }

    setSaving(true);
    try {
      await saveStay(
        {
          ...form,
          guest_name: form.guest_name.trim(),
          guest_email: form.guest_email?.trim() || null,
          guest_phone: form.guest_phone?.trim() || null,
          guest_document: form.guest_document?.trim() || null,
          notes: form.notes?.trim() || null,
          total_amount: Number(total) || 0,
          amount_paid: Number(form.amount_paid) || 0,
        },
        stay?.id,
      );
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      wide
      title={stay ? `Editar hospedagem #${stay.id}` : "Nova hospedagem"}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="adm-btn adm-btn-ghost"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="stay-form"
            className="adm-btn adm-btn-primary"
            disabled={saving}
          >
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      <form id="stay-form" className="adm-form-grid" onSubmit={handleSubmit}>
        <label>
          Entrada
          <input
            type="date"
            value={form.check_in}
            onChange={(e) => set("check_in", e.target.value)}
            required
          />
        </label>
        <label>
          Saída
          <input
            type="date"
            value={form.check_out}
            min={addDays(form.check_in, 1)}
            onChange={(e) => set("check_out", e.target.value)}
            required
          />
        </label>
        <label className="span-2">
          Quarto{" "}
          {validDates && (
            <small className="adm-muted">({nights} noite(s))</small>
          )}
          <select
            value={form.room_id || ""}
            onChange={(e) => set("room_id", Number(e.target.value))}
            required
          >
            <option value="">Selecione…</option>
            {selectableRooms.map((r) => {
              const busy = busyRoomIds.has(r.id);
              return (
                <option key={r.id} value={r.id} disabled={busy}>
                  {r.number} · {roomTypeLabel[r.type]} · até {r.capacity}{" "}
                  pessoa(s) · {formatCurrency(r.nightly_rate)}/noite
                  {busy ? " — ocupado" : ""}
                </option>
              );
            })}
          </select>
        </label>

        <label className="span-2">
          Nome do hóspede
          <input
            value={form.guest_name}
            onChange={(e) => set("guest_name", e.target.value)}
            required
          />
        </label>
        <label>
          E-mail
          <input
            type="email"
            value={form.guest_email || ""}
            onChange={(e) => set("guest_email", e.target.value)}
          />
        </label>
        <label>
          Telefone / WhatsApp
          <input
            value={form.guest_phone || ""}
            onChange={(e) => set("guest_phone", e.target.value)}
          />
        </label>
        <label>
          Documento (CPF/RG/Passaporte)
          <input
            value={form.guest_document || ""}
            onChange={(e) => set("guest_document", e.target.value)}
          />
        </label>
        <label>
          Nº de hóspedes
          <input
            type="number"
            min={1}
            max={selectedRoom?.capacity || 10}
            value={form.guests_count}
            onChange={(e) => set("guests_count", Number(e.target.value))}
          />
        </label>

        <label>
          Status
          <select
            value={form.status}
            onChange={(e) => set("status", e.target.value as StayStatus)}
          >
            {Object.entries(stayStatusLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Origem
          <select
            value={form.source}
            onChange={(e) => set("source", e.target.value as StaySource)}
          >
            {Object.entries(staySourceLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Valor total (R$)
          <input
            type="number"
            min={0}
            step="0.01"
            value={total}
            onChange={(e) => {
              setTotalTouched(true);
              set("total_amount", Number(e.target.value));
            }}
          />
          {!totalTouched && selectedRoom && (
            <small className="adm-muted">
              Calculado: {nights} × {formatCurrency(selectedRoom.nightly_rate)}
            </small>
          )}
        </label>
        <label>
          Valor pago (R$)
          <input
            type="number"
            min={0}
            step="0.01"
            value={form.amount_paid}
            onChange={(e) => set("amount_paid", Number(e.target.value))}
          />
        </label>

        <label className="span-2">
          Observações
          <textarea
            rows={2}
            value={form.notes || ""}
            onChange={(e) => set("notes", e.target.value)}
          />
        </label>

        {error && (
          <p className="adm-error span-2" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
};

export default StayForm;
