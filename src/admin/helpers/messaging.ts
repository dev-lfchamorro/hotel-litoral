/**
 * Normaliza um telefone para o formato do WhatsApp (somente dígitos, com DDI).
 * Números brasileiros com DDD (10 ou 11 dígitos) recebem o prefixo 55.
 */
export const toWhatsAppNumber = (phone: string | null | undefined) => {
  const digits = (phone || "").replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return null;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits.length >= 12 ? digits : null;
};

export const whatsAppUrl = (phone: string, text: string) =>
  `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

export const mailtoUrl = (email: string, subject: string, body: string) =>
  `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

export const replyTemplates = (name: string) => [
  {
    label: "Disponibilidade",
    text: `Olá, ${firstName(name)}! Obrigado pelo contato com o Hotel Litoral. Temos disponibilidade para as datas solicitadas. Podemos confirmar a sua reserva?`,
  },
  {
    label: "Pedir datas",
    text: `Olá, ${firstName(name)}! Obrigado pelo contato com o Hotel Litoral. Para verificar a disponibilidade, poderia nos informar as datas de entrada e saída e o número de hóspedes?`,
  },
  {
    label: "Sem disponibilidade",
    text: `Olá, ${firstName(name)}! Obrigado pelo contato com o Hotel Litoral. Infelizmente não temos disponibilidade para as datas solicitadas. Podemos sugerir outras datas?`,
  },
];
