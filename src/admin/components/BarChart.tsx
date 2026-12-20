import React, { useEffect, useRef, useState } from "react";

export type BarDatum = {
  key: string;
  /** Rótulo curto do eixo X */
  label: string;
  /** Rótulo completo para tooltip/tabela */
  fullLabel: string;
  value: number;
  display: string;
};

type BarChartProps = {
  title: string;
  data: BarDatum[];
  max?: number;
  formatTick?: (value: number) => string;
  valueHeader?: string;
  height?: number;
};

const PAD = { top: 12, right: 8, bottom: 26, left: 40 };

/** Gráfico de barras de série única, SVG puro, com tooltip e vista de tabela. */
const BarChart: React.FC<BarChartProps> = ({
  title,
  data,
  max,
  formatTick = (v) => String(v),
  valueHeader = "Valor",
  height = 220,
}) => {
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);

  // O viewBox acompanha a largura real, para o texto não escalar com o card
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width);
      if (next > 0) setWidth(next);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const innerW = width - PAD.left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const peak = max ?? Math.max(1, ...data.map((d) => d.value));
  const ticks = [0, 0.5, 1].map((t) => t * peak);
  const slot = innerW / Math.max(1, data.length);
  const gap = 2;
  const barW = Math.max(2, slot - gap);
  const labelEvery = Math.ceil(
    data.length / Math.max(2, Math.floor(innerW / 64)),
  );

  const barPath = (x: number, h: number) => {
    if (h <= 0) return "";
    const r = Math.min(4, barW / 2, h);
    const y = PAD.top + innerH - h;
    const base = PAD.top + innerH;
    return `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${base} Z`;
  };

  const hovered = hover !== null ? data[hover] : null;
  const tooltipLeft =
    hover !== null ? ((PAD.left + hover * slot + slot / 2) / width) * 100 : 0;

  return (
    <div className="adm-chart" ref={wrapRef}>
      <div className="adm-chart-head">
        <h3>{title}</h3>
        <button
          className="adm-link-btn"
          onClick={() => setShowTable(!showTable)}
          aria-pressed={showTable}
        >
          {showTable ? "Ver gráfico" : "Ver tabela"}
        </button>
      </div>

      {showTable ? (
        <div className="adm-table-wrap adm-chart-table">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Período</th>
                <th className="num">{valueHeader}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.key}>
                  <td>{d.fullLabel}</td>
                  <td className="num">{d.display}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="adm-chart-plot">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={title}
            onMouseLeave={() => setHover(null)}
          >
            {ticks.map((t) => {
              const y = PAD.top + innerH - (t / peak) * innerH;
              return (
                <g key={t}>
                  <line
                    x1={PAD.left}
                    x2={width - PAD.right}
                    y1={y}
                    y2={y}
                    className={t === 0 ? "adm-axis" : "adm-grid"}
                  />
                  <text
                    x={PAD.left - 6}
                    y={y + 4}
                    textAnchor="end"
                    className="adm-tick"
                  >
                    {formatTick(t)}
                  </text>
                </g>
              );
            })}

            {data.map((d, i) => {
              const x = PAD.left + i * slot + gap / 2;
              const h = (Math.min(d.value, peak) / peak) * innerH;
              return (
                <g key={d.key}>
                  <path
                    d={barPath(x, h)}
                    className={`adm-bar ${hover === i ? "is-hover" : ""}`}
                  />
                  {/* área de hover maior que a barra */}
                  <rect
                    x={PAD.left + i * slot}
                    y={PAD.top}
                    width={slot}
                    height={innerH}
                    fill="transparent"
                    tabIndex={0}
                    aria-label={`${d.fullLabel}: ${d.display}`}
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                  />
                  {i % labelEvery === 0 && (
                    <text
                      x={PAD.left + i * slot + slot / 2}
                      y={height - 8}
                      textAnchor="middle"
                      className="adm-tick"
                    >
                      {d.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {hovered && (
            <div
              className="adm-tooltip"
              style={{ left: `${tooltipLeft}%` }}
              role="status"
            >
              <strong>{hovered.display}</strong>
              <span>{hovered.fullLabel}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default BarChart;
