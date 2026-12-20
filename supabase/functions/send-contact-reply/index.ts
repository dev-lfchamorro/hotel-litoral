// Supabase Edge Function (Deno): envia a resposta por e-mail via Resend
// e registra o envio no histórico do contato.
//
// Deploy:
//   supabase functions deploy send-contact-reply
//   supabase secrets set RESEND_API_KEY=re_xxx MAIL_FROM="Hotel Litoral <reservas@hotellitoral.com.br>"
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const resendKey = Deno.env.get("RESEND_API_KEY");
  const mailFrom = Deno.env.get("MAIL_FROM");
  if (!resendKey || !mailFrom) {
    return json({ error: "E-mail sender is not configured" }, 500);
  }

  // Cliente com o JWT de quem chamou: o RLS garante que só admins passam.
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } }
  );

  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin");
  if (adminError || !isAdmin) return json({ error: "Forbidden" }, 403);

  const { contactId, subject, message } = await req.json().catch(() => ({}));
  if (!contactId || !subject?.trim() || !message?.trim()) {
    return json({ error: "contactId, subject and message are required" }, 400);
  }

  const { data: contact, error: contactError } = await supabase
    .from("contact")
    .select("id, name, email")
    .eq("id", contactId)
    .single();
  if (contactError || !contact?.email) return json({ error: "Contact not found" }, 404);

  const resendResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: mailFrom,
      to: [contact.email],
      subject,
      text: message,
      html: `<div style="font-family:Arial,sans-serif;white-space:pre-wrap">${escapeHtml(message)}</div>`,
    }),
  });

  if (!resendResponse.ok) {
    const detail = await resendResponse.text();
    return json({ error: "E-mail provider error", detail }, 502);
  }

  const { error: logError } = await supabase.from("contact_replies").insert({
    contact_id: contact.id,
    channel: "email",
    subject,
    message,
  });
  await supabase
    .from("contact")
    .update({ status: "replied", replied_at: new Date().toISOString() })
    .eq("id", contact.id);

  return json({ ok: true, logged: !logError });
});
