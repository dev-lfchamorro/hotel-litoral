import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Badge, { BadgeTone } from "../components/Badge";
import ReplyModal from "../components/ReplyModal";
import { formatDateTime } from "../helpers/format";
import { contactStatusLabel } from "../helpers/labels";
import { toWhatsAppNumber } from "../helpers/messaging";
import { useAsync } from "../helpers/useAsync";
import {
  deleteContact,
  listContactReplies,
  listContacts,
  updateContactNotes,
  updateContactStatus,
} from "../services/api";
import { Contact, ContactStatus, ReplyChannel } from "../types";

const statusTone: Record<ContactStatus, BadgeTone> = {
  new: "warning",
  replied: "good",
  archived: "neutral",
};

type Filter = ContactStatus | "all";

const filters: { value: Filter; label: string }[] = [
  { value: "new", label: "Novos" },
  { value: "replied", label: "Respondidos" },
  { value: "archived", label: "Arquivados" },
  { value: "all", label: "Todos" },
];

const toCsv = (rows: Contact[]) => {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["Data", "Nome", "E-mail", "Telefone", "Mensagem", "Status"];
  const lines = rows.map((c) =>
    [
      formatDateTime(c.created_at),
      c.name,
      c.email,
      c.phone,
      c.message,
      contactStatusLabel[c.status],
    ]
      .map(esc)
      .join(";"),
  );
  return "﻿" + [header.map(esc).join(";"), ...lines].join("\n");
};

const Contacts: React.FC = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>("new");
  const [search, setSearch] = useState("");
  const [reply, setReply] = useState<ReplyChannel | null>(null);
  const [notes, setNotes] = useState("");
  const [actionError, setActionError] = useState("");

  const { data: contacts, loading, error, reload } = useAsync(listContacts);
  const selectedId = Number(params.get("id")) || null;
  const selected = contacts?.find((c) => c.id === selectedId) || null;

  const replies = useAsync(
    () => (selectedId ? listContactReplies(selectedId) : Promise.resolve([])),
    [selectedId],
  );

  useEffect(() => {
    setNotes(selected?.admin_notes || "");
    setActionError("");
  }, [selected?.id, selected?.admin_notes]);

  // Ao abrir um contato por link direto, mostra-o mesmo fora do filtro atual
  useEffect(() => {
    if (selected && filter !== "all" && selected.status !== filter) {
      setFilter("all");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const counts = useMemo(() => {
    const base = {
      new: 0,
      replied: 0,
      archived: 0,
      all: contacts?.length || 0,
    };
    contacts?.forEach((c) => (base[c.status] += 1));
    return base;
  }, [contacts]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (contacts || []).filter(
      (c) =>
        (filter === "all" || c.status === filter) &&
        (!q ||
          [c.name, c.email, c.phone, c.message]
            .join(" ")
            .toLowerCase()
            .includes(q)),
    );
  }, [contacts, filter, search]);

  const select = (id: number | null) => {
    const next = new URLSearchParams(params);
    id ? next.set("id", String(id)) : next.delete("id");
    setParams(next, { replace: true });
  };

  const run = async (action: () => Promise<unknown>) => {
    setActionError("");
    try {
      await action();
      await reload();
    } catch (err) {
      setActionError((err as Error).message);
    }
  };

  const exportCsv = () => {
    const blob = new Blob([toCsv(visible)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contatos-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="adm-page">
      <header className="adm-page-head">
        <div>
          <h1>Contatos</h1>
          <p className="adm-muted">
            Pessoas que preencheram o formulário do site
          </p>
        </div>
        <button
          className="adm-btn"
          onClick={exportCsv}
          disabled={!visible.length}
        >
          Exportar CSV
        </button>
      </header>

      <div className="adm-toolbar">
        <div className="adm-tabs" role="tablist">
          {filters.map((f) => (
            <button
              key={f.value}
              role="tab"
              aria-selected={filter === f.value}
              className={`adm-tab ${filter === f.value ? "is-active" : ""}`}
              onClick={() => setFilter(f.value)}
            >
              {f.label} <span className="adm-count">{counts[f.value]}</span>
            </button>
          ))}
        </div>
        <input
          className="adm-search"
          type="search"
          placeholder="Buscar por nome, e-mail, telefone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <p className="adm-error">{error}</p>}

      <div className={`adm-master-detail ${selected ? "has-detail" : ""}`}>
        <div className="adm-card adm-table-wrap">
          <table className="adm-table is-clickable">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Contato</th>
                <th>Mensagem</th>
                <th>Recebido</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && !contacts && (
                <tr>
                  <td colSpan={5} className="adm-muted">
                    Carregando…
                  </td>
                </tr>
              )}
              {contacts && visible.length === 0 && (
                <tr>
                  <td colSpan={5} className="adm-muted">
                    Nenhum contato encontrado.
                  </td>
                </tr>
              )}
              {visible.map((c) => (
                <tr
                  key={c.id}
                  className={c.id === selectedId ? "is-selected" : ""}
                  onClick={() => select(c.id)}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && select(c.id)}
                >
                  <td>
                    <strong>{c.name}</strong>
                  </td>
                  <td>
                    <div>{c.email}</div>
                    <small className="adm-muted">{c.phone || "—"}</small>
                  </td>
                  <td className="adm-ellipsis">{c.message}</td>
                  <td className="adm-nowrap">{formatDateTime(c.created_at)}</td>
                  <td>
                    <Badge tone={statusTone[c.status]}>
                      {contactStatusLabel[c.status]}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selected && (
          <aside className="adm-card adm-detail">
            <div className="adm-section-head">
              <h2>{selected.name}</h2>
              <button
                className="adm-icon-btn"
                aria-label="Fechar"
                onClick={() => select(null)}
              >
                ×
              </button>
            </div>
            <Badge tone={statusTone[selected.status]}>
              {contactStatusLabel[selected.status]}
            </Badge>

            <dl className="adm-dl">
              <dt>E-mail</dt>
              <dd>
                <a href={`mailto:${selected.email}`}>{selected.email}</a>
              </dd>
              <dt>Telefone</dt>
              <dd>{selected.phone || "—"}</dd>
              <dt>Recebido</dt>
              <dd>{formatDateTime(selected.created_at)}</dd>
              {selected.replied_at && (
                <>
                  <dt>Respondido</dt>
                  <dd>{formatDateTime(selected.replied_at)}</dd>
                </>
              )}
            </dl>

            <blockquote className="adm-message">{selected.message}</blockquote>

            <div className="adm-actions">
              <button
                className="adm-btn adm-btn-primary"
                onClick={() => setReply("email")}
              >
                ✉ Responder por e-mail
              </button>
              <button
                className="adm-btn adm-btn-whatsapp"
                onClick={() => setReply("whatsapp")}
                disabled={!toWhatsAppNumber(selected.phone)}
                title={
                  toWhatsAppNumber(selected.phone)
                    ? undefined
                    : "Telefone ausente ou inválido"
                }
              >
                WhatsApp
              </button>
            </div>
            <div className="adm-actions">
              {selected.status !== "replied" && (
                <button
                  className="adm-btn"
                  onClick={() =>
                    run(() => updateContactStatus(selected.id, "replied"))
                  }
                >
                  Marcar como respondido
                </button>
              )}
              {selected.status !== "archived" ? (
                <button
                  className="adm-btn"
                  onClick={() =>
                    run(() => updateContactStatus(selected.id, "archived"))
                  }
                >
                  Arquivar
                </button>
              ) : (
                <button
                  className="adm-btn"
                  onClick={() =>
                    run(() => updateContactStatus(selected.id, "new"))
                  }
                >
                  Reabrir
                </button>
              )}
              <button
                className="adm-btn"
                onClick={() =>
                  navigate("/admin/hospedagens", {
                    state: { fromContact: selected },
                  })
                }
              >
                Criar reserva
              </button>
            </div>

            <label>
              Anotações internas
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: pediu orçamento para 3 noites em janeiro"
              />
            </label>
            {notes !== (selected.admin_notes || "") && (
              <button
                className="adm-btn"
                onClick={() =>
                  run(() => updateContactNotes(selected.id, notes))
                }
              >
                Salvar anotações
              </button>
            )}

            <h3>Histórico de respostas</h3>
            <ul className="adm-timeline">
              {replies.data?.length === 0 && (
                <li className="adm-muted">Nenhuma resposta registrada.</li>
              )}
              {replies.data?.map((r) => (
                <li key={r.id}>
                  <small className="adm-muted">
                    {r.channel === "email" ? "E-mail" : "WhatsApp"} ·{" "}
                    {formatDateTime(r.created_at)}
                  </small>
                  {r.subject && <strong>{r.subject}</strong>}
                  <p>{r.message}</p>
                </li>
              ))}
            </ul>

            {actionError && <p className="adm-error">{actionError}</p>}

            <button
              className="adm-btn adm-btn-danger-link"
              onClick={() => {
                if (window.confirm(`Excluir o contato de ${selected.name}?`)) {
                  run(async () => {
                    await deleteContact(selected.id);
                    select(null);
                  });
                }
              }}
            >
              Excluir contato
            </button>
          </aside>
        )}
      </div>

      {selected && reply && (
        <ReplyModal
          contact={selected}
          channel={reply}
          onClose={() => setReply(null)}
          onSent={() => {
            setReply(null);
            reload();
            replies.reload();
          }}
        />
      )}
    </div>
  );
};

export default Contacts;
