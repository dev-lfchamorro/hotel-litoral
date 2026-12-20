import React, { useState } from "react";
import Badge, { BadgeTone } from "../components/Badge";
import Modal from "../components/Modal";
import { formatCurrency, formatDate, todayISO } from "../helpers/format";
import {
  occupancyLabel,
  roomStatusLabel,
  roomTypeCapacity,
  roomTypeLabel,
} from "../helpers/labels";
import { roomOccupancy } from "../helpers/occupancy";
import { useAsync } from "../helpers/useAsync";
import {
  deleteRoom,
  listRooms,
  listStaysBetween,
  saveRoom,
} from "../services/api";
import { Room, RoomInput, RoomOccupancy, RoomStatus, RoomType } from "../types";
import { addDays } from "../helpers/format";

const occupancyTone: Record<RoomOccupancy, BadgeTone> = {
  free: "good",
  arriving: "warning",
  occupied: "info",
  maintenance: "critical",
};

const emptyRoom: RoomInput = {
  number: "",
  type: "duplo",
  capacity: 2,
  floor: null,
  nightly_rate: 0,
  status: "active",
  notes: "",
};

const RoomForm: React.FC<{
  room: Room | null;
  onClose: () => void;
  onSaved: () => void;
}> = ({ room, onClose, onSaved }) => {
  const [form, setForm] = useState<RoomInput>(() =>
    room
      ? {
          number: room.number,
          type: room.type,
          capacity: room.capacity,
          floor: room.floor,
          nightly_rate: room.nightly_rate,
          status: room.status,
          notes: room.notes,
        }
      : emptyRoom,
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof RoomInput>(key: K, value: RoomInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await saveRoom(
        {
          ...form,
          number: form.number.trim(),
          notes: form.notes?.trim() || null,
          nightly_rate: Number(form.nightly_rate) || 0,
        },
        room?.id,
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
      title={room ? `Editar quarto ${room.number}` : "Novo quarto"}
      onClose={onClose}
      footer={
        <>
          <button className="adm-btn adm-btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="room-form"
            className="adm-btn adm-btn-primary"
            disabled={saving}
          >
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      <form id="room-form" className="adm-form-grid" onSubmit={handleSubmit}>
        <label>
          Número
          <input
            value={form.number}
            onChange={(e) => set("number", e.target.value)}
            required
          />
        </label>
        <label>
          Andar
          <input
            type="number"
            value={form.floor ?? ""}
            onChange={(e) =>
              set(
                "floor",
                e.target.value === "" ? null : Number(e.target.value),
              )
            }
          />
        </label>
        <label>
          Tipo
          <select
            value={form.type}
            onChange={(e) => {
              const type = e.target.value as RoomType;
              setForm((f) => ({
                ...f,
                type,
                capacity: roomTypeCapacity[type],
              }));
            }}
          >
            {Object.entries(roomTypeLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Capacidade
          <input
            type="number"
            min={1}
            value={form.capacity}
            onChange={(e) => set("capacity", Number(e.target.value))}
            required
          />
        </label>
        <label>
          Diária (R$)
          <input
            type="number"
            min={0}
            step="0.01"
            value={form.nightly_rate}
            onChange={(e) => set("nightly_rate", Number(e.target.value))}
          />
        </label>
        <label>
          Status
          <select
            value={form.status}
            onChange={(e) => set("status", e.target.value as RoomStatus)}
          >
            {Object.entries(roomStatusLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="span-2">
          Observações
          <textarea
            rows={2}
            value={form.notes || ""}
            onChange={(e) => set("notes", e.target.value)}
          />
        </label>
        {error && <p className="adm-error span-2">{error}</p>}
      </form>
    </Modal>
  );
};

const Rooms: React.FC = () => {
  const today = todayISO();
  const [editing, setEditing] = useState<Room | null | undefined>(undefined);
  const [actionError, setActionError] = useState("");

  const { data, loading, error, reload } = useAsync(async () => {
    const [rooms, stays] = await Promise.all([
      listRooms(),
      listStaysBetween(addDays(today, -60), addDays(today, 1)),
    ]);
    return { rooms, stays };
  }, [today]);

  const rooms = data?.rooms || [];

  return (
    <div className="adm-page">
      <header className="adm-page-head">
        <div>
          <h1>Quartos</h1>
          <p className="adm-muted">
            {rooms.length} quarto(s) · capacidade total{" "}
            {rooms
              .filter((r) => r.status === "active")
              .reduce((sum, r) => sum + r.capacity, 0)}{" "}
            pessoa(s)
          </p>
        </div>
        <button
          className="adm-btn adm-btn-primary"
          onClick={() => setEditing(null)}
        >
          + Novo quarto
        </button>
      </header>

      {(error || actionError) && (
        <p className="adm-error">{error || actionError}</p>
      )}

      <div className="adm-card adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Quarto</th>
              <th>Tipo</th>
              <th className="num">Capacidade</th>
              <th className="num">Diária</th>
              <th>Cadastro</th>
              <th>Agora</th>
              <th aria-label="Ações" />
            </tr>
          </thead>
          <tbody>
            {loading && !data && (
              <tr>
                <td colSpan={7} className="adm-muted">
                  Carregando…
                </td>
              </tr>
            )}
            {data && rooms.length === 0 && (
              <tr>
                <td colSpan={7} className="adm-muted">
                  Nenhum quarto cadastrado. Clique em “Novo quarto”.
                </td>
              </tr>
            )}
            {rooms.map((room) => {
              const { state, stay } = roomOccupancy(room, data!.stays, today);
              return (
                <tr key={room.id}>
                  <td>
                    <strong>{room.number}</strong>
                    {room.floor !== null && (
                      <div className="adm-muted adm-small">
                        {room.floor}º andar
                      </div>
                    )}
                  </td>
                  <td>{roomTypeLabel[room.type]}</td>
                  <td className="num">{room.capacity}</td>
                  <td className="num">{formatCurrency(room.nightly_rate)}</td>
                  <td>{roomStatusLabel[room.status]}</td>
                  <td>
                    <Badge tone={occupancyTone[state]}>
                      {occupancyLabel[state]}
                    </Badge>
                    {stay && (
                      <div className="adm-muted adm-small">
                        {stay.guest_name} · até {formatDate(stay.check_out)}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="adm-row-actions">
                      <button
                        className="adm-btn adm-btn-sm"
                        onClick={() => setEditing(room)}
                      >
                        Editar
                      </button>
                      <button
                        className="adm-btn adm-btn-sm adm-btn-ghost"
                        onClick={async () => {
                          if (
                            !window.confirm(`Excluir o quarto ${room.number}?`)
                          )
                            return;
                          setActionError("");
                          try {
                            await deleteRoom(room.id);
                            reload();
                          } catch (err) {
                            setActionError(
                              `${(err as Error).message} Dica: marque o quarto como “Inativo”.`,
                            );
                          }
                        }}
                      >
                        Excluir
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing !== undefined && (
        <RoomForm
          room={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            reload();
          }}
        />
      )}
    </div>
  );
};

export default Rooms;
