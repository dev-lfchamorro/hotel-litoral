import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Badge, { BadgeTone } from "../components/Badge";
import StatTile from "../components/StatTile";
import StayForm from "../components/StayForm";
import {
  formatCurrency,
  formatDate,
  nightsBetween,
  todayISO,
} from "../helpers/format";
import {
  roomTypeLabel,
  staySourceLabel,
  stayStatusLabel,
} from "../helpers/labels";
import { toWhatsAppNumber, whatsAppUrl } from "../helpers/messaging";
import { useAsync } from "../helpers/useAsync";
import {
  deleteStay,
  listRooms,
  listStays,
  updateStayStatus,
} from "../services/api";
import { Contact, Stay, StayStatus } from "../types";

const statusTone: Record<StayStatus, BadgeTone> = {
  reserved: "warning",
  checked_in: "info",
  checked_out: "good",
  cancelled: "neutral",
};

type Tab = "hosted" | "upcoming" | "history" | "all";

const tabs: { value: Tab; label: string }[] = [
  { value: "hosted", label: "Hospedados agora" },
  { value: "upcoming", label: "Reservas futuras" },
  { value: "history", label: "Histórico" },
  { value: "all", label: "Todas" },
];

const Stays: React.FC = () => {
  const today = todayISO();
  const location = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("hosted");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Stay | null | undefined>(undefined);
  const [fromContact, setFromContact] = useState<Contact | null>(null);
  const [actionError, setActionError] = useState("");

  const { data, loading, error, reload } = useAsync(async () => {
    const [rooms, stays] = await Promise.all([listRooms(), listStays()]);
    return { rooms, stays };
  });

  // "Criar reserva" vindo da tela de contatos
  useEffect(() => {
    const contact = (location.state as { fromContact?: Contact } | null)
      ?.fromContact;
    if (contact) {
      setFromContact(contact);
      setEditing(null);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate]);

  const stays = useMemo(() => data?.stays || [], [data]);
  const rooms = data?.rooms || [];

  const groups = useMemo(() => {
    const hosted = stays.filter((s) => s.status === "checked_in");
    const upcoming = stays
      .filter((s) => s.status === "reserved" && s.check_out > today)
      .sort((a, b) => a.check_in.localeCompare(b.check_in));
    const history = stays.filter(
      (s) =>
        s.status === "checked_out" ||
        s.status === "cancelled" ||
        (s.status === "reserved" && s.check_out <= today),
    );
    return { hosted, upcoming, history, all: stays };
  }, [stays, today]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups[tab].filter(
      (s) =>
        !q ||
        [
          s.guest_name,
          s.guest_email,
          s.guest_phone,
          s.guest_document,
          s.room?.number,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q),
    );
  }, [groups, tab, search]);

  const activeRooms = rooms.filter((r) => r.status === "active").length;
  const guestsNow = groups.hosted.reduce((sum, s) => sum + s.guests_count, 0);
  const pendingBalance = groups.hosted.reduce(
    (sum, s) => sum + Number(s.total_amount) - Number(s.amount_paid),
    0,
  );

  const run = async (action: () => Promise<unknown>) => {
    setActionError("");
    try {
      await action();
      await reload();
    } catch (err) {
      setActionError((err as Error).message);
    }
  };

  return (
    <div className="adm-page">
      <header className="adm-page-head">
        <div>
          <h1>Hospedagens</h1>
          <p className="adm-muted">Reservas, check-in e check-out</p>
        </div>
        <button
          className="adm-btn adm-btn-primary"
          onClick={() => {
            setFromContact(null);
            setEditing(null);
          }}
          disabled={!rooms.length}
          title={rooms.length ? undefined : "Cadastre quartos primeiro"}
        >
          + Nova hospedagem
        </button>
      </header>

      <section className="adm-stats">
        <StatTile accent label="Hóspedes agora" value={guestsNow} />
        <StatTile
          label="Quartos ocupados"
          value={`${groups.hosted.length} / ${activeRooms}`}
          hint={`${Math.max(0, activeRooms - groups.hosted.length)} livre(s)`}
        />
        <StatTile label="Reservas futuras" value={groups.upcoming.length} />
        <StatTile
          label="Saldo a receber (hospedados)"
          value={formatCurrency(pendingBalance)}
        />
      </section>

      <div className="adm-toolbar">
        <div className="adm-tabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={tab === t.value}
              className={`adm-tab ${tab === t.value ? "is-active" : ""}`}
              onClick={() => setTab(t.value)}
            >
              {t.label}{" "}
              <span className="adm-count">{groups[t.value].length}</span>
            </button>
          ))}
        </div>
        <input
          className="adm-search"
          type="search"
          placeholder="Buscar hóspede, documento, quarto…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {(error || actionError) && (
        <p className="adm-error">{error || actionError}</p>
      )}

      <div className="adm-card adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Hóspede</th>
              <th>Quarto</th>
              <th>Período</th>
              <th className="num">Valor</th>
              <th>Status</th>
              <th aria-label="Ações" />
            </tr>
          </thead>
          <tbody>
            {loading && !data && (
              <tr>
                <td colSpan={6} className="adm-muted">
                  Carregando…
                </td>
              </tr>
            )}
            {data && visible.length === 0 && (
              <tr>
                <td colSpan={6} className="adm-muted">
                  Nenhuma hospedagem nesta lista.
                </td>
              </tr>
            )}
            {visible.map((s) => {
              const balance = Number(s.total_amount) - Number(s.amount_paid);
              const phone = toWhatsAppNumber(s.guest_phone);
              const late = s.status === "checked_in" && s.check_out < today;
              return (
                <tr key={s.id}>
                  <td>
                    <strong>{s.guest_name}</strong>
                    <div className="adm-muted adm-small">
                      {s.guests_count} hóspede(s) · {staySourceLabel[s.source]}
                      {s.guest_phone && <> · {s.guest_phone}</>}
                    </div>
                  </td>
                  <td>
                    {s.room?.number}
                    <div className="adm-muted adm-small">
                      {s.room && roomTypeLabel[s.room.type]}
                    </div>
                  </td>
                  <td className="adm-nowrap">
                    {formatDate(s.check_in)} → {formatDate(s.check_out)}
                    <div className="adm-muted adm-small">
                      {nightsBetween(s.check_in, s.check_out)} noite(s)
                    </div>
                  </td>
                  <td className="num">
                    {formatCurrency(s.total_amount)}
                    {balance > 0 && s.status !== "cancelled" && (
                      <div className="adm-small adm-warn-text">
                        falta {formatCurrency(balance)}
                      </div>
                    )}
                  </td>
                  <td>
                    <Badge tone={late ? "critical" : statusTone[s.status]}>
                      {late ? "Saída atrasada" : stayStatusLabel[s.status]}
                    </Badge>
                  </td>
                  <td>
                    <div className="adm-row-actions">
                      {s.status === "reserved" && (
                        <button
                          className="adm-btn adm-btn-sm adm-btn-primary"
                          onClick={() =>
                            run(() => updateStayStatus(s.id, "checked_in"))
                          }
                        >
                          Check-in
                        </button>
                      )}
                      {s.status === "checked_in" && (
                        <button
                          className="adm-btn adm-btn-sm adm-btn-primary"
                          onClick={() => {
                            const msg =
                              balance > 0
                                ? `Saldo pendente de ${formatCurrency(balance)}. Confirmar check-out?`
                                : "Confirmar check-out?";
                            if (window.confirm(msg)) {
                              run(() => updateStayStatus(s.id, "checked_out"));
                            }
                          }}
                        >
                          Check-out
                        </button>
                      )}
                      {phone && (
                        <a
                          className="adm-btn adm-btn-sm"
                          href={whatsAppUrl(phone, `Olá, ${s.guest_name}! `)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          WhatsApp
                        </a>
                      )}
                      <button
                        className="adm-btn adm-btn-sm"
                        onClick={() => {
                          setFromContact(null);
                          setEditing(s);
                        }}
                      >
                        Editar
                      </button>
                      {s.status === "reserved" && (
                        <button
                          className="adm-btn adm-btn-sm adm-btn-ghost"
                          onClick={() =>
                            window.confirm(
                              `Cancelar a reserva de ${s.guest_name}?`,
                            ) && run(() => updateStayStatus(s.id, "cancelled"))
                          }
                        >
                          Cancelar
                        </button>
                      )}
                      {s.status === "cancelled" && (
                        <button
                          className="adm-btn adm-btn-sm adm-btn-ghost"
                          onClick={() =>
                            window.confirm("Excluir definitivamente?") &&
                            run(() => deleteStay(s.id))
                          }
                        >
                          Excluir
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing !== undefined && (
        <StayForm
          rooms={rooms}
          stays={stays}
          stay={editing}
          fromContact={fromContact}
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

export default Stays;
