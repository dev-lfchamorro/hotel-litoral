-- Remove TODOS os dados de demonstração (marcados com [DEMO] / @demo.test).
-- Não toca em contatos, quartos ou hospedagens reais.
delete from public.stays where notes like '[DEMO]%';
delete from public.contact_replies where contact_id in (select id from public.contact where email like '%@demo.test');
delete from public.contact where email like '%@demo.test';
delete from public.rooms where notes like '[DEMO]%'
  and not exists (select 1 from public.stays s where s.room_id = rooms.id);
