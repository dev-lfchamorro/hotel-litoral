-- Dados de demonstração para o painel. Remover com supabase/demo/cleanup.sql
-- Data de referência: :today é substituída antes de executar.
do $$
declare
  today date := '__TODAY__';
  first_names text[] := array['Ana','Bruno','Carla','Diego','Elisa','Fábio','Gabriela','Hugo','Iara','João','Karen','Luís','Mariana','Nelson','Olívia','Paulo','Renata','Sérgio','Tatiane','Vitor','Juliana','Rafael','Camila','Thiago'];
  last_names text[] := array['Souza','Lima','Dias','Rocha','Prado','Nunes','Melo','Reis','Costa','Pires','Alves','Moura','Santos','Oliveira','Ferreira','Barbosa','Cardoso','Teixeira'];
  sources text[] := array['direct','whatsapp','site','booking','direct','whatsapp'];
  r record;
  d date;
  ci date;
  co date;
  nights int;
  st text;
  total numeric;
  paid numeric;
  gname text;
  msgs text[] := array[
    'Olá, gostaria de saber o valor da diária para casal no fim de semana.',
    'Vocês têm quarto para 4 pessoas no réveillon? Somos 2 adultos e 2 crianças.',
    'Aceitam animais de estimação de pequeno porte?',
    'Qual o horário de check-in e check-out?',
    'Gostaria de reservar 3 noites a partir de 10/01. Tem disponibilidade?',
    'O café da manhã está incluso na diária?',
    'Vocês ficam perto da praia de Atalaia? Tem estacionamento?',
    'Preciso de um quarto triplo para o carnaval, qual o valor?',
    'Fazem desconto para estadias de uma semana?',
    'Boa tarde! Tem quarto single disponível para amanhã?'];
  i int;
  cid bigint;
  created timestamptz;
  cstatus text;
begin
  perform setseed(0.42);

  -- Quartos
  insert into public.rooms (number, type, capacity, floor, nightly_rate, status, notes) values
    ('101','single',1,1,160,'active','[DEMO] dado de teste'),
    ('102','duplo',2,1,230,'active','[DEMO] dado de teste'),
    ('103','duplo',2,1,230,'active','[DEMO] dado de teste'),
    ('104','triplo',3,1,300,'active','[DEMO] dado de teste'),
    ('201','duplo',2,2,250,'active','[DEMO] dado de teste'),
    ('202','triplo',3,2,320,'active','[DEMO] dado de teste'),
    ('203','quadruplo',4,2,380,'active','[DEMO] dado de teste'),
    ('204','quintuplo',5,2,450,'active','[DEMO] dado de teste'),
    ('301','duplo',2,3,270,'active','[DEMO] dado de teste'),
    ('302','single',1,3,170,'maintenance','[DEMO] dado de teste - pintura')
  on conflict (number) do nothing;

  -- Hospedagens: percorre cada quarto de -60 a +21 dias
  for r in select * from public.rooms where notes like '[DEMO]%' and status = 'active' order by number loop
    d := today - 60 + (random() * 3)::int;
    while d < today + 21 loop
      -- ocupação maior no passado recente e nos fins de semana
      d := d + (case when random() < 0.7 then 0 else 1 + (random() * 2)::int end);
      nights := 1 + (random() * 4)::int;
      ci := d;
      co := d + nights;
      exit when ci >= today + 21;

      if co < today then st := 'checked_out';
      elsif ci = today then st := 'reserved';           -- chegada hoje
      elsif ci < today then st := 'checked_in';         -- inclui saídas de hoje (co = today)
      else st := 'reserved';
      end if;
      if random() < 0.06 and ci > today - 30 then st := 'cancelled'; end if;

      total := nights * r.nightly_rate;
      paid := case st
        when 'checked_out' then total
        when 'checked_in' then case when random() < 0.5 then total else round(total / 2) end
        when 'reserved' then case when random() < 0.4 then round(total * 0.3) else 0 end
        else 0 end;
      gname := first_names[1 + (random() * (array_length(first_names,1) - 1))::int] || ' ' ||
               last_names[1 + (random() * (array_length(last_names,1) - 1))::int];

      insert into public.stays (room_id, guest_name, guest_email, guest_phone, guests_count,
        check_in, check_out, status, source, total_amount, amount_paid, notes, created_at)
      values (r.id, gname, lower(split_part(gname,' ',1)) || '.' || (100 + (random()*899)::int) || '@demo.test',
        '79 9' || (8000 + (random()*1999)::int) || '-' || (1000 + (random()*8999)::int),
        1 + (random() * (r.capacity - 1))::int, ci, co, st,
        sources[1 + (random() * (array_length(sources,1) - 1))::int], total, paid,
        '[DEMO]', (ci - (3 + (random()*20)::int))::timestamptz);

      d := co;
    end loop;
  end loop;

  -- Contatos do formulário (últimos 45 dias)
  for i in 1..34 loop
    created := (today - (random() * 45)::int)::timestamptz + make_interval(hours => 8 + (random()*13)::int, mins => (random()*59)::int);
    if i <= 3 then created := today::timestamptz + make_interval(hours => 9 + i * 3); end if;
    gname := first_names[1 + (random() * (array_length(first_names,1) - 1))::int] || ' ' ||
             last_names[1 + (random() * (array_length(last_names,1) - 1))::int];
    cstatus := case
      when created > (today - 3)::timestamptz then 'new'
      when random() < 0.12 then 'new'
      when random() < 0.15 then 'archived'
      else 'replied' end;

    insert into public.contact (name, email, phone, message, created_at, status, replied_at)
    values (gname, lower(replace(gname,' ','.')) || '@demo.test',
      case when random() < 0.8 then '79 9' || (8000 + (random()*1999)::int) || '-' || (1000 + (random()*8999)::int) end,
      msgs[1 + (random() * (array_length(msgs,1) - 1))::int], created, cstatus,
      case when cstatus = 'replied' then created + interval '3 hours' end)
    returning id into cid;

    if cstatus = 'replied' then
      insert into public.contact_replies (contact_id, channel, subject, message, created_at)
      values (cid, case when random() < 0.6 then 'whatsapp' else 'email' end,
        'Hotel Litoral - resposta ao seu contato',
        'Olá, ' || split_part(gname,' ',1) || '! Obrigado pelo contato com o Hotel Litoral. Temos disponibilidade para as datas solicitadas.',
        created + interval '3 hours');
    end if;
  end loop;
end $$;
