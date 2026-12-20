# Panel administrativo (`/admin`)

Panel para el dueño del hotel: dashboard, contatos del formulario (responder por e-mail/WhatsApp),
hospedagens (reservas, check-in/check-out) y quartos. Usa Supabase (Auth + Postgres + RLS).

## Puesta en marcha

1. **Migración**: ejecutar `supabase/migrations/20261125000000_admin_panel.sql` en el SQL Editor de Supabase
   (o `supabase db push`). Es idempotente.
   - Activa RLS en `contact`: el sitio solo puede **insertar**; leer/editar queda restringido a administradores.
2. **Usuario del dueño**: Authentication → Users → *Add user* (e-mail + contraseña). Luego:
   ```sql
   insert into public.admins (user_id)
     select id from auth.users where email = 'dono@exemplo.com';
   ```
   Recomendado: desactivar *Allow new users to sign up* en Authentication → Providers → Email.
3. **Variables** (`.env` / `.env.local`):
   - `REACT_APP_SUPABASE_CLIENT_ANON_KEY` (ya existente)
   - `REACT_APP_SUPABASE_URL=https://<proyecto>.supabase.co` (si se omite, se deriva de `REACT_APP_API_URL`)
4. **Quartos**: cargarlos desde *Quartos → Novo quarto* (o con el `insert` comentado en la migración).
5. **Servidor**: `/admin` es una ruta del SPA; el hosting debe reescribir rutas desconocidas a `index.html`
   (igual que `/rooms` o `/contact`).

## Responder contatos

- **WhatsApp**: abre `wa.me` con el mensaje prellenado (números BR de 10/11 dígitos reciben el prefijo `55`).
- **E-mail** por defecto: abre el cliente de correo con asunto y mensaje prellenados.
- **E-mail directo desde el panel** (opcional, vía [Resend](https://resend.com)):
  ```bash
  supabase functions deploy send-contact-reply
  supabase secrets set RESEND_API_KEY=re_xxx MAIL_FROM="Hotel Litoral <reservas@hotellitoral.com.br>"
  ```
  y definir `REACT_APP_EMAIL_SENDER_ENABLED=true`.

Toda respuesta queda registrada en `contact_replies` y el contato pasa a *Respondido*.
