-- Since For All — account provisioning notes
-- IMPORTANT: create the account first through the student signup page using an email inbox you control.
-- Replace the email below with the exact email used at signup.
-- This script is an ADMIN-only operation. Never expose it or a service-role key in frontend code.

-- 1) Demo student: set the new account to grade 3 preparatory / general and fund ONLY this account.
do $$
declare
  v_email text := 'nenon5170@gmail.com';
  v_uid uuid;
begin
  select id into v_uid from auth.users where lower(email)=lower(v_email);
  if v_uid is null then
    raise exception 'Create the demo Auth account first, then replace the email in this script.';
  end if;
  update public.profiles
  set full_name='محمد أحمد', role='student', stage='prep', grade=3, track='general'
  where id=v_uid;
  insert into public.wallets(user_id,balance) values(v_uid,50000)
  on conflict(user_id) do update set balance=50000;
end $$;

-- WARNING: rerunning the block above resets this one wallet to 50,000 EGP.
-- Do not rerun after purchase testing unless you intentionally want to reset the demo balance.

-- 2) Provision the teacher separately. Create their Auth account first, then run this block
--    with the teacher's exact email. Do not create a public teacher signup route.
-- update public.profiles p set role='teacher'
-- from auth.users u
-- where p.id=u.id and lower(u.email)=lower('REPLACE_WITH_TEACHER_EMAIL');
