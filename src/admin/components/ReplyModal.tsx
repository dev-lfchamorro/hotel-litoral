import React, { useState } from "react";
import {
  mailtoUrl,
  replyTemplates,
  toWhatsAppNumber,
  whatsAppUrl,
} from "../helpers/messaging";
import {
  isEmailSenderEnabled,
  logContactReply,
  sendContactEmail,
} from "../services/api";
import { Contact, ReplyChannel } from "../types";
import Modal from "./Modal";

type ReplyModalProps = {
  contact: Contact;
  channel: ReplyChannel;
  onClose: () => void;
  onSent: () => void;
};

const ReplyModal: React.FC<ReplyModalProps> = ({
  contact,
  channel,
  onClose,
  onSent,
}) => {
  const templates = replyTemplates(contact.name);
  const [subject, setSubject] = useState(
    "Hotel Litoral - resposta ao seu contato",
  );
  const [message, setMessage] = useState(templates[0].text);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const phone = toWhatsAppNumber(contact.phone);

  const isEmail = channel === "email";
  const canSend = message.trim() && (isEmail ? subject.trim() : phone);

  const handleSend = async () => {
    if (!canSend) return;
    setError("");
    setSending(true);
    try {
      if (isEmail && isEmailSenderEnabled) {
        await sendContactEmail(contact.id, subject.trim(), message.trim());
      } else {
        // Abre o canal na mesma interação do clique (evita bloqueio de pop-up)
        if (isEmail) {
          window.location.href = mailtoUrl(contact.email, subject, message);
        } else {
          window.open(whatsAppUrl(phone!, message), "_blank", "noopener");
        }
        await logContactReply(
          contact.id,
          channel,
          message.trim(),
          isEmail ? subject.trim() : undefined,
        );
      }
      onSent();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const actionLabel = isEmail
    ? isEmailSenderEnabled
      ? "Enviar e-mail"
      : "Abrir no e-mail"
    : "Abrir no WhatsApp";

  return (
    <Modal
      title={`Responder ${contact.name} por ${isEmail ? "e-mail" : "WhatsApp"}`}
      onClose={onClose}
      footer={
        <>
          <button className="adm-btn adm-btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="adm-btn adm-btn-primary"
            onClick={handleSend}
            disabled={!canSend || sending}
          >
            {sending ? "Enviando…" : actionLabel}
          </button>
        </>
      }
    >
      <p className="adm-muted">
        Para:{" "}
        {isEmail ? contact.email : phone ? `+${phone}` : "sem telefone válido"}
      </p>

      {!isEmail && !phone && (
        <p className="adm-error">
          O telefone informado ({contact.phone || "vazio"}) não é válido para
          WhatsApp. Responda por e-mail.
        </p>
      )}

      <div className="adm-chips">
        {templates.map((t) => (
          <button
            key={t.label}
            type="button"
            className="adm-chip"
            onClick={() => setMessage(t.text)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isEmail && (
        <label>
          Assunto
          <input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
      )}
      <label>
        Mensagem
        <textarea
          rows={7}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>

      <details className="adm-quote">
        <summary>Mensagem original</summary>
        <p>{contact.message}</p>
      </details>

      {!isEmailSenderEnabled && isEmail && (
        <p className="adm-muted adm-small">
          O e-mail será aberto no seu programa de e-mail já preenchido. A
          resposta fica registrada no histórico do contato.
        </p>
      )}
      {error && (
        <p className="adm-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
};

export default ReplyModal;
