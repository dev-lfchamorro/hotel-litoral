import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import Badge, { BadgeTone } from "../components/Badge";
import BarChart, { BarDatum } from "../components/BarChart";
import StatTile from "../components/StatTile";
import {
  addDays,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatPercent,
  formatShortDay,
  todayISO,
  toISODate,
} from "../helpers/format";
import { occupancyLabel, roomTypeLabel } from "../helpers/labels";
import { occupancySeries, roomOccupancy } from "../helpers/occupancy";
import { useAsync } from "../helpers/useAsync";
import { listContacts, listRooms, listStaysBetween } from "../services/api";
import { RoomOccupancy } from "../types";

const occupancyTone: Record<RoomOccupancy, BadgeTone> = {
  free: "good",
  arriving: "warning",
  occupied: "info",
  maintenance: "critical",
};

const PAST_DAYS = 30;
const FORECAST_DAYS = 14;

const Dashboard: React.FC = () => {
  const today = todayISO();

  const { data, loading, error, reload } = useAsync(async () => {
    const now = new Date();
    const monthStart = toISODate(
      new Date(now.getFullYear(), now.getMonth(), 1),
    );
    const nextMonth = toISODate(
      new Date(now.getFullYear(), now.getMonth() + 1, 1),
    );
    const from = [addDays(today, -(PAST_DAYS - 1)), monthStart].sort()[0];
    const to = [addDays(today, FORECAST_DAYS + 1), nextMonth].sort()[1];

    const [rooms, stays, contacts] = await Promise.all([
      listRooms(),
      listStaysBetween(from, to),
      listContacts(),
    ]);
    return { rooms, stays, contacts, monthStart, nextMonth };
  }, [today]);

  const view = useMemo(() => {
    if (!data) return null;
    const { rooms, stays, contacts, monthStart, nextMonth } = data;

    const activeRooms = rooms.filter((r) => r.status === "active");
    const roomStates = rooms.map((room) => ({
      room,
      ...roomOccupancy(room, stays, today),
    }));
    const count = (state: RoomOccupancy) =>
      roomStates.filter((r) => r.state === state).length;

    const hosted = stays.filter((s) => s.status === "checked_in");
    const guestsNow = hosted.reduce((sum, s) => sum + s.guests_count, 0);
    const arrivals = stays.filter(
      (s) =>
        s.status === "reserved" && s.check_in <= today && today < s.check_out,
    );
    const departures = hosted.filter((s) => s.check_out <= today);

    const monthStays = stays.filter(
      (s) =>
        s.status !== "cancelled" &&
        s.check_in >= monthStart &&
        s.check_in < nextMonth,
    );
    const revenue = monthStays.reduce(
      (sum, s) => sum + Number(s.total_amount),
      0,
    );
    const received = monthStays.reduce(
      (sum, s) => sum + Number(s.amount_paid),
      0,
    );

    const occupiedNow = count("occupied");
    const rateNow = activeRooms.length ? occupiedNow / activeRooms.length : 0;

    const toBars = (series: ReturnType<typeof occupancySeries>): BarDatum[] =>
      series.map((p) => ({
        key: p.day,
        label: formatShortDay(p.day),
        fullLabel: `${formatDate(p.day)} · ${p.occupied} quarto(s)`,
        value: p.rate,
        display: formatPercent(p.rate),
      }));

    const pastOccupancy = toBars(
      occupancySeries(
        rooms,
        stays,
        addDays(today, -(PAST_DAYS - 1)),
        PAST_DAYS,
      ),
    );
    const forecast = toBars(
      occupancySeries(rooms, stays, today, FORECAST_DAYS),
    );
    const avgOccupancy =
      pastOccupancy.reduce((sum, d) => sum + d.value, 0) / pastOccupancy.length;

    const contactsByDay: BarDatum[] = Array.from(
      { length: PAST_DAYS },
      (_, i) => {
        const day = addDays(today, -(PAST_DAYS - 1) + i);
        const total = contacts.filter(
          (c) => toISODate(new Date(c.created_at)) === day,
        ).length;
        return {
          key: day,
          label: formatShortDay(day),
          fullLabel: formatDate(day),
          value: total,
          display: `${total} contato(s)`,
        };
      },
    );

    const pending = contacts.filter((c) => c.status === "new");
    const contacts30 = contactsByDay.reduce((sum, d) => sum + d.value, 0);
    const replied = contacts.filter((c) => c.status === "replied").length;
    const answerRate = contacts.length ? replied / contacts.length : 0;

    return {
      roomStates,
      activeRooms: activeRooms.length,
      totalRooms: rooms.length,
      free: count("free"),
      maintenance: count("maintenance"),
      occupiedNow,
      rateNow,
      guestsNow,
      arrivals,
      departures,
      revenue,
      received,
      monthStays: monthStays.length,
      pastOccupancy,
      forecast,
      avgOccupancy,
      contactsByDay,
      pending,
      contacts30,
      answerRate,
    };
  }, [data, today]);

  if (loading && !view) return <p className="adm-muted">Carregando…</p>;
  if (error) {
    return (
      <div className="adm-card adm-error-box">
        <p>Não foi possível carregar o dashboard: {error}</p>
        <button className="adm-btn" onClick={reload}>
          Tentar novamente
        </button>
      </div>
    );
  }
  if (!view) return null;

  const monthName = new Date().toLocaleDateString("pt-BR", { month: "long" });

  return (
    <div className="adm-page">
      <header className="adm-page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="adm-muted">
            {new Date().toLocaleDateString("pt-BR", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        <button className="adm-btn" onClick={reload} disabled={loading}>
          {loading ? "Atualizando…" : "Atualizar"}
        </button>
      </header>

      {view.totalRooms === 0 && (
        <div className="adm-card adm-callout">
          Nenhum quarto cadastrado ainda.{" "}
          <Link to="/admin/quartos">Cadastre os quartos</Link> para ver ocupação
          e disponibilidade.
        </div>
      )}

      <section className="adm-stats">
        <StatTile
          accent
          label="Hóspedes agora"
          value={view.guestsNow}
          hint={`em ${view.occupiedNow} quarto(s)`}
        />
        <StatTile
          label="Quartos disponíveis hoje"
          value={`${view.free} / ${view.activeRooms}`}
          hint={
            view.maintenance
              ? `${view.maintenance} em manutenção/inativo(s)`
              : "todos os quartos ativos"
          }
        />
        <StatTile
          label="Ocupação hoje"
          value={formatPercent(view.rateNow)}
          hint={`média 30 dias: ${formatPercent(view.avgOccupancy)}`}
        />
        <StatTile
          label="Chegadas / saídas hoje"
          value={`${view.arrivals.length} / ${view.departures.length}`}
          hint="check-ins pendentes / check-outs"
        />
        <StatTile
          label="Contatos sem resposta"
          value={view.pending.length}
          hint={
            <Link to="/admin/contatos">
              {view.contacts30} nos últimos 30 dias · responder →
            </Link>
          }
        />
        <StatTile
          label={`Receita de ${monthName}`}
          value={formatCurrency(view.revenue)}
          hint={`recebido ${formatCurrency(view.received)} · ${view.monthStays} reserva(s)`}
        />
      </section>

      <section className="adm-grid-2">
        <div className="adm-card">
          <BarChart
            title="Taxa de ocupação — últimos 30 dias"
            data={view.pastOccupancy}
            max={1}
            formatTick={formatPercent}
            valueHeader="Ocupação"
          />
        </div>
        <div className="adm-card">
          <BarChart
            title="Ocupação prevista — próximos 14 dias"
            data={view.forecast}
            max={1}
            formatTick={formatPercent}
            valueHeader="Ocupação"
          />
        </div>
      </section>

      <section className="adm-card">
        <div className="adm-section-head">
          <h3>Situação dos quartos</h3>
          <Link to="/admin/hospedagens">Gerenciar hospedagens →</Link>
        </div>
        {view.roomStates.length === 0 ? (
          <p className="adm-muted">Sem quartos cadastrados.</p>
        ) : (
          <div className="adm-room-grid">
            {view.roomStates.map(({ room, state, stay }) => (
              <div key={room.id} className={`adm-room-tile state-${state}`}>
                <div className="adm-room-tile-head">
                  <strong>{room.number}</strong>
                  <small>{roomTypeLabel[room.type]}</small>
                </div>
                <Badge tone={occupancyTone[state]}>
                  {occupancyLabel[state]}
                </Badge>
                {stay && (
                  <small className="adm-room-guest">
                    {stay.guest_name} · até {formatDate(stay.check_out)}
                  </small>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="adm-grid-3">
        <div className="adm-card">
          <h3>Chegadas de hoje</h3>
          <ul className="adm-list">
            {view.arrivals.length === 0 && (
              <li className="adm-muted">Nenhuma</li>
            )}
            {view.arrivals.map((s) => (
              <li key={s.id}>
                <strong>{s.guest_name}</strong>
                <span className="adm-muted">
                  Quarto {s.room?.number} · {s.guests_count} hóspede(s)
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="adm-card">
          <h3>Saídas de hoje</h3>
          <ul className="adm-list">
            {view.departures.length === 0 && (
              <li className="adm-muted">Nenhuma</li>
            )}
            {view.departures.map((s) => (
              <li key={s.id}>
                <strong>{s.guest_name}</strong>
                <span className="adm-muted">
                  Quarto {s.room?.number} · saldo{" "}
                  {formatCurrency(
                    Number(s.total_amount) - Number(s.amount_paid),
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="adm-card">
          <div className="adm-section-head">
            <h3>Contatos pendentes</h3>
            <span className="adm-muted">
              {formatPercent(view.answerRate)} respondidos
            </span>
          </div>
          <ul className="adm-list">
            {view.pending.length === 0 && (
              <li className="adm-muted">Tudo respondido 🎉</li>
            )}
            {view.pending.slice(0, 5).map((c) => (
              <li key={c.id}>
                <Link to={`/admin/contatos?id=${c.id}`}>
                  <strong>{c.name}</strong>
                </Link>
                <span className="adm-muted">
                  {formatDateTime(c.created_at)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="adm-card">
        <BarChart
          title="Contatos recebidos pelo site — últimos 30 dias"
          data={view.contactsByDay}
          valueHeader="Contatos"
          formatTick={(v) => (Number.isInteger(v) ? String(v) : "")}
          height={180}
        />
      </section>
    </div>
  );
};

export default Dashboard;
