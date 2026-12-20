import React from "react";

export type BadgeTone = "good" | "warning" | "critical" | "info" | "neutral";

const icons: Record<BadgeTone, string> = {
  good: "●",
  warning: "◆",
  critical: "■",
  info: "▲",
  neutral: "○",
};

/** Cor sempre acompanhada de ícone + texto (nunca só cor). */
const Badge: React.FC<{ tone: BadgeTone; children: React.ReactNode }> = ({
  tone,
  children,
}) => (
  <span className={`adm-badge tone-${tone}`}>
    <span aria-hidden="true">{icons[tone]}</span>
    {children}
  </span>
);

export default Badge;
