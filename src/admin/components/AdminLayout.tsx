import React, { Suspense, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const links = [
  { to: "/admin", label: "Dashboard", icon: "▦", end: true },
  { to: "/admin/contatos", label: "Contatos", icon: "✉" },
  { to: "/admin/hospedagens", label: "Hospedagens", icon: "☾" },
  { to: "/admin/quartos", label: "Quartos", icon: "⌂" },
];

const AdminLayout: React.FC = () => {
  const { session, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className={`adm-shell ${open ? "is-open" : ""}`}>
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <img src="/hl-logo.png" alt="" />
          <span>Hotel Litoral</span>
        </div>
        <nav>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `adm-nav ${isActive ? "is-active" : ""}`
              }
            >
              <span aria-hidden="true">{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="adm-sidebar-footer">
          <small title={session?.user.email}>{session?.user.email}</small>
          <a href="/" target="_blank" rel="noreferrer">
            Ver site ↗
          </a>
          <button className="adm-btn adm-btn-ghost" onClick={signOut}>
            Sair
          </button>
        </div>
      </aside>
      <button
        className="adm-menu-toggle"
        aria-label="Abrir menu"
        onClick={() => setOpen(!open)}
      >
        ☰
      </button>
      <main className="adm-main">
        <Suspense fallback={<div className="adm-muted">Carregando…</div>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
};

export default AdminLayout;
