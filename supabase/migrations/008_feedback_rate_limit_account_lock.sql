create or replace function private.enforce_feedback_rate_limit()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_key text; v_count integer;
begin
 v_key := coalesce(new.user_id::text,nullif(new.device_key,''),'guest');
 perform pg_advisory_xact_lock(hashtext(v_key));
 select count(*) into v_count from public.feedback f
 where f.created_at > now()-interval '1 hour'
 and ((new.device_key is not null and f.device_key=new.device_key) or (new.user_id is not null and f.user_id=new.user_id));
 if v_count >= 5 then raise exception 'Hourly feedback limit reached'; end if;
 return new;
end;
$$;
revoke all on function private.enforce_feedback_rate_limit() from public,anon,authenticated;