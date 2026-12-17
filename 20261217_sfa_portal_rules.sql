-- Applied to project rdratiuwajcuyubeyrwj on 2026-12-17.
-- Demo seed courses outside preparatory grade 3 remain in the DB as drafts.
update public.courses set status='draft'
where is_demo=true and not (stage='prep' and grade=3);

alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check check(method in ('fawry','wallet_test'));
alter table public.payments add column if not exists payment_reference text;
revoke update on table public.profiles from authenticated;
grant update(full_name) on table public.profiles to authenticated;
alter table public.wallets alter column balance set default 0;

create or replace function public.purchase_course(p_course_id uuid) returns uuid
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid := (select auth.uid()); v_price numeric; v_enrollment uuid;
begin
 if v_uid is null then raise exception 'not_authenticated'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and p.role='student') then raise exception 'student_account_required'; end if;
 select c.price into v_price from public.courses c join public.profiles p on p.id=v_uid
 where c.id=p_course_id and c.status='published' and c.stage=p.stage and c.grade=p.grade and c.track=p.track;
 if v_price is null then raise exception 'course_not_available_for_profile'; end if;
 if exists(select 1 from public.enrollments e where e.user_id=v_uid and e.course_id=p_course_id) then raise exception 'already_enrolled'; end if;
 update public.wallets set balance=balance-v_price where user_id=v_uid and balance>=v_price;
 if not found then raise exception 'insufficient_balance'; end if;
 insert into public.payments(user_id,course_id,amount,method,status) values(v_uid,p_course_id,v_price,'wallet_test','paid');
 insert into public.enrollments(user_id,course_id,paid_amount) values(v_uid,p_course_id,v_price) returning id into v_enrollment;
 return v_enrollment;
end; $$;
revoke all on function public.purchase_course(uuid) from public,anon;
grant execute on function public.purchase_course(uuid) to authenticated;

create or replace function public.request_fawry_payment(p_course_id uuid,p_reference text) returns uuid
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid := (select auth.uid()); v_price numeric; v_payment uuid;
begin
 if v_uid is null then raise exception 'not_authenticated'; end if;
 if coalesce(length(trim(p_reference)),0)<4 then raise exception 'valid_fawry_reference_required'; end if;
 select c.price into v_price from public.courses c join public.profiles p on p.id=v_uid
 where c.id=p_course_id and c.status='published' and c.stage=p.stage and c.grade=p.grade and c.track=p.track;
 if v_price is null then raise exception 'course_not_available_for_profile'; end if;
 if exists(select 1 from public.enrollments e where e.user_id=v_uid and e.course_id=p_course_id) then raise exception 'already_enrolled'; end if;
 if exists(select 1 from public.payments x where x.user_id=v_uid and x.course_id=p_course_id and x.status='pending') then raise exception 'pending_payment_already_exists'; end if;
 insert into public.payments(user_id,course_id,amount,method,status,payment_reference)
 values(v_uid,p_course_id,v_price,'fawry','pending',trim(p_reference)) returning id into v_payment;
 return v_payment;
end; $$;
revoke all on function public.request_fawry_payment(uuid,text) from public,anon;
grant execute on function public.request_fawry_payment(uuid,text) to authenticated;

create or replace function public.confirm_fawry_payment(p_payment_id uuid) returns uuid
language plpgsql security definer set search_path=''
as $$
declare v_user uuid; v_course uuid; v_amount numeric; v_enrollment uuid;
begin
 if (select auth.uid()) is null or not public.is_teacher() then raise exception 'teacher_only'; end if;
 update public.payments set status='paid' where id=p_payment_id and method='fawry' and status='pending'
 returning user_id,course_id,amount into v_user,v_course,v_amount;
 if v_user is null then raise exception 'pending_payment_not_found'; end if;
 insert into public.enrollments(user_id,course_id,paid_amount) values(v_user,v_course,v_amount)
 on conflict do nothing returning id into v_enrollment;
 return v_enrollment;
end; $$;
revoke all on function public.confirm_fawry_payment(uuid) from public,anon;
grant execute on function public.confirm_fawry_payment(uuid) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('course-media','course-media',true,3145728,array['image/jpeg','image/png','image/webp']),
 ('lesson-videos','lesson-videos',false,524288000,array['video/mp4','video/webm','video/quicktime'])
on conflict(id) do nothing;
drop policy if exists "SFA public course media read" on storage.objects;
create policy "SFA public course media read" on storage.objects for select to anon,authenticated using(bucket_id='course-media');
drop policy if exists "SFA teacher manages course media" on storage.objects;
create policy "SFA teacher manages course media" on storage.objects for all to authenticated using(bucket_id='course-media' and public.is_teacher()) with check(bucket_id='course-media' and public.is_teacher());
drop policy if exists "SFA students read eligible lesson videos" on storage.objects;
create policy "SFA students read eligible lesson videos" on storage.objects for select to authenticated using(bucket_id='lesson-videos' and exists(select 1 from public.lesson_videos lv join public.lessons l on l.id=lv.lesson_id where lv.video_path=name and (l.is_free_preview or public.is_enrolled(l.course_id))));
drop policy if exists "SFA teacher manages lesson videos" on storage.objects;
create policy "SFA teacher manages lesson videos" on storage.objects for all to authenticated using(bucket_id='lesson-videos' and public.is_teacher()) with check(bucket_id='lesson-videos' and public.is_teacher());

update public.courses set thumbnail_url=case when track='languages' then 'assets/chemistry.webp' else 'assets/physics.webp' end
where stage='prep' and grade=3 and is_demo=true;

-- Restrict helper functions to authenticated requests; trigger helper is not a public API.
revoke all on function public.is_teacher() from public,anon;
grant execute on function public.is_teacher() to authenticated;
revoke all on function public.is_enrolled(uuid) from public,anon;
grant execute on function public.is_enrolled(uuid) to authenticated;
revoke all on function public.handle_new_user() from public,anon,authenticated;
