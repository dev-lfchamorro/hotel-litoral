import React, { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { isSupabaseConfigured } from "../config/supabase";
import "./admin.scss";
import AdminLayout from "./components/AdminLayout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./views/Login";

const Dashboard = lazy(() => import("./views/Dashboard"));
const Contacts = lazy(() => import("./views/Contacts"));
const Stays = lazy(() => import("./views/Stays"));
const Rooms = lazy(() => import("./views/Rooms"));

const Protected: React.FC<{ children: React.ReactElement }> = ({
  children,
}) => {
  const { session, isAdmin, loading } = useAuth();
  if (loading) return <div className="adm-fullscreen">Carregando…</div>;
  if (!session || !isAdmin) return <Navigate to="/admin/login" replace />;
  return children;
};

const AdminApp: React.FC = () => {
  if (!isSupabaseConfigured) {
    return (
      <div className="admin">
        <div className="adm-fullscreen">
          <div className="adm-card adm-login">
            <h1>Painel não configurado</h1>
            <p className="adm-muted">
              Defina REACT_APP_SUPABASE_URL e REACT_APP_SUPABASE_CLIENT_ANON_KEY
              no arquivo .env e reinicie a aplicação.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AuthProvider>
      <div className="admin">
        <Suspense fallback={<div className="adm-fullscreen">Carregando…</div>}>
          <Routes>
            <Route path="login" element={<Login />} />
            <Route
              element={
                <Protected>
                  <AdminLayout />
                </Protected>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="contatos" element={<Contacts />} />
              <Route path="hospedagens" element={<Stays />} />
              <Route path="quartos" element={<Rooms />} />
            </Route>
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </div>
    </AuthProvider>
  );
};

export default AdminApp;
