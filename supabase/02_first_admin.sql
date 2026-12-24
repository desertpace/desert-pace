-- Makes you the first admin. Run this ONCE, after 01_schema.sql.
-- Before you press Run, replace the email below with the email you will sign in with.

insert into public.leaders (email, name, club, role, approved)
values (lower('PUT-YOUR-EMAIL-HERE@example.com'), 'Marc Payan', 'We Do Hard Things', 'admin', true)
on conflict (email) do update set role = 'admin', approved = true;
