import React from "react";

type StatTileProps = {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  accent?: boolean;
};

const StatTile: React.FC<StatTileProps> = ({ label, value, hint, accent }) => (
  <div className={`adm-card adm-stat ${accent ? "is-accent" : ""}`}>
    <span className="adm-stat-label">{label}</span>
    <strong className="adm-stat-value">{value}</strong>
    {hint && <span className="adm-stat-hint">{hint}</span>}
  </div>
);

export default StatTile;
