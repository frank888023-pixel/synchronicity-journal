create or replace function public.migrate_guest_data(p_payload jsonb,p_choices jsonb default '{}'::jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp
as $$
declare v_user uuid:=auth.uid(); item jsonb; v_date date; v_existing uuid; v_id uuid; v_person uuid; v_local_person uuid; v_self boolean; v_name text; v_choice text; v_inserted integer:=0; v_skipped integer:=0; v_conflicts integer:=0;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' then raise exception 'Invalid migration payload'; end if;
 create temp table guest_people_map(local_id uuid primary key,cloud_id uuid not null) on commit drop;
 for item in select value from jsonb_array_elements(coalesce(p_payload->'diaries','[]'::jsonb)) loop
  v_date:=(item->>'diary_date')::date;select id into v_existing from public.diaries where user_id=v_user and diary_date=v_date;
  if v_existing is null then
   insert into public.diaries(id,user_id,diary_date,mood,life_log,moon_phase,moon_sign) values(coalesce(nullif(item->>'id','')::uuid,gen_random_uuid()),v_user,v_date,nullif(item->>'mood',''),coalesce(item->>'life_log',''),item->>'moon_phase',item->>'moon_sign') on conflict(user_id,diary_date) do nothing returning id into v_id;
   if v_id is null then v_skipped:=v_skipped+1;else v_inserted:=v_inserted+1;end if;
  else
   v_conflicts:=v_conflicts+1;v_choice:=p_choices->>v_date::text;
   if v_choice is null then raise exception 'Unresolved diary conflict on %',v_date;end if;
   if v_choice='local' then update public.diaries set mood=nullif(item->>'mood',''),life_log=coalesce(item->>'life_log',''),moon_phase=item->>'moon_phase',moon_sign=item->>'moon_sign',updated_at=now() where id=v_existing and user_id=v_user;v_inserted:=v_inserted+1;
   elsif v_choice='merge' then update public.diaries set mood=coalesce(mood,nullif(item->>'mood','')),life_log=case when coalesce(life_log,'')='' then coalesce(item->>'life_log','') else life_log end,moon_phase=coalesce(moon_phase,item->>'moon_phase'),moon_sign=coalesce(moon_sign,item->>'moon_sign'),updated_at=now() where id=v_existing and user_id=v_user;v_inserted:=v_inserted+1;
   elsif v_choice='cloud' then v_skipped:=v_skipped+1;else raise exception 'Invalid diary conflict choice for %',v_date;end if;
  end if;
 end loop;
 for item in select value from jsonb_array_elements(coalesce(p_payload->'tarot_readings','[]'::jsonb)) loop
  if exists(select 1 from public.tarot_readings r where r.user_id=v_user and r.reading_date=(item->>'reading_date')::date and r.question=coalesce(item->>'question','') and r.cards=coalesce(item->'cards','[]'::jsonb)) then v_skipped:=v_skipped+1;
  else insert into public.tarot_readings(id,user_id,reading_date,draw_mode,spread_type,question,cards,intuition,interpretation,reflection,share_tone,moon_phase,moon_sign,created_at) values(coalesce(nullif(item->>'id','')::uuid,gen_random_uuid()),v_user,(item->>'reading_date')::date,coalesce(item->>'draw_mode','digital'),coalesce(item->>'spread_type','one'),coalesce(item->>'question',''),coalesce(item->'cards','[]'::jsonb),coalesce(item->>'intuition',''),coalesce(item->'interpretation','{}'::jsonb),item->>'reflection',item->>'share_tone',item->>'moon_phase',item->>'moon_sign',coalesce(nullif(item->>'created_at','')::timestamptz,now()));v_inserted:=v_inserted+1;end if;
 end loop;
 for item in select value from jsonb_array_elements(coalesce(p_payload->'people','[]'::jsonb)) loop
  v_local_person:=coalesce(nullif(item->>'id','')::uuid,gen_random_uuid());select id into v_existing from public.people where id=v_local_person and user_id=v_user;
  if v_existing is null and nullif(item->>'birth_date','') is not null and nullif(item->>'latitude','') is not null and nullif(item->>'longitude','') is not null then
   select id into v_existing from public.people where user_id=v_user and birth_date=(item->>'birth_date')::date and birth_time is not distinct from nullif(item->>'birth_time','')::time and latitude is not distinct from nullif(item->>'latitude','')::double precision and longitude is not distinct from nullif(item->>'longitude','')::double precision limit 1;
  end if;
  if v_existing is not null then insert into guest_people_map(local_id,cloud_id) values(v_local_person,v_existing) on conflict(local_id) do update set cloud_id=excluded.cloud_id;v_skipped:=v_skipped+1;
  else v_self:=coalesce((item->>'is_self')::boolean,false);v_name:=coalesce(item->>'display_name','人物');if v_self and exists(select 1 from public.people where user_id=v_user and is_self) then v_self:=false;v_name:=v_name||'（本機）';end if;
   insert into public.people(id,user_id,display_name,is_self,birth_date,birth_time,birth_time_uncertain,birthplace,latitude,longitude,timezone,house_system) values(v_local_person,v_user,v_name,v_self,nullif(item->>'birth_date','')::date,nullif(item->>'birth_time','')::time,coalesce((item->>'birth_time_uncertain')::boolean,false),item->>'birthplace',nullif(item->>'latitude','')::double precision,nullif(item->>'longitude','')::double precision,item->>'timezone',coalesce(item->>'house_system','placidus'));
   insert into guest_people_map(local_id,cloud_id) values(v_local_person,v_local_person);v_inserted:=v_inserted+1;
  end if;
 end loop;
 for item in select value from jsonb_array_elements(coalesce(p_payload->'natal_interpretations','[]'::jsonb)) loop
  v_local_person:=nullif(item->>'person_id','')::uuid;select cloud_id into v_person from guest_people_map where local_id=v_local_person;v_person:=coalesce(v_person,v_local_person);
  if not exists(select 1 from public.natal_interpretations where id=(item->>'id')::uuid and user_id=v_user) then insert into public.natal_interpretations(id,user_id,person_id,payload,created_at) values(coalesce(nullif(item->>'id','')::uuid,gen_random_uuid()),v_user,v_person,coalesce(item->'payload',item),coalesce(nullif(item->>'created_at','')::timestamptz,now()));v_inserted:=v_inserted+1;else v_skipped:=v_skipped+1;end if;
 end loop;
 for item in select value from jsonb_array_elements(coalesce(p_payload->'transit_analyses','[]'::jsonb)) loop
  v_local_person:=nullif(item->>'person_id','')::uuid;select cloud_id into v_person from guest_people_map where local_id=v_local_person;v_person:=coalesce(v_person,v_local_person);
  if not exists(select 1 from public.transit_analyses where id=(item->>'id')::uuid and user_id=v_user) then insert into public.transit_analyses(id,user_id,person_id,analysis_date,payload,created_at) values(coalesce(nullif(item->>'id','')::uuid,gen_random_uuid()),v_user,v_person,(item->>'analysis_date')::date,coalesce(item->'payload',item),coalesce(nullif(item->>'created_at','')::timestamptz,now()));v_inserted:=v_inserted+1;else v_skipped:=v_skipped+1;end if;
 end loop;
 for item in select value from jsonb_array_elements(coalesce(p_payload->'decision_advices','[]'::jsonb)) loop
  v_local_person:=nullif(item->>'person_id','')::uuid;select cloud_id into v_person from guest_people_map where local_id=v_local_person;v_person:=coalesce(v_person,v_local_person);
  if not exists(select 1 from public.decision_advices where id=(item->>'id')::uuid and user_id=v_user) then insert into public.decision_advices(id,user_id,person_id,title,start_date,end_date,options,payload,created_at) values(coalesce(nullif(item->>'id','')::uuid,gen_random_uuid()),v_user,v_person,coalesce(item->>'title','抉擇分析'),(item->>'start_date')::date,(item->>'end_date')::date,coalesce(item->'options','[]'::jsonb),coalesce(item->'payload',item),coalesce(nullif(item->>'created_at','')::timestamptz,now()));v_inserted:=v_inserted+1;else v_skipped:=v_skipped+1;end if;
 end loop;
 for item in select value from jsonb_array_elements(coalesce(p_payload->'app_settings','[]'::jsonb)) loop
  insert into public.app_settings(id,user_id,setting_key,payload,updated_at) values(coalesce(nullif(item->>'id','')::uuid,gen_random_uuid()),v_user,item->>'setting_key',coalesce(item->'payload','{}'::jsonb),now()) on conflict(user_id,setting_key) do nothing;
  if found then v_inserted:=v_inserted+1;else v_skipped:=v_skipped+1;end if;
 end loop;
 return jsonb_build_object('inserted',v_inserted,'skipped',v_skipped,'conflicts',v_conflicts);
end;
$$;
revoke all on function public.migrate_guest_data(jsonb,jsonb) from public,anon;
grant execute on function public.migrate_guest_data(jsonb,jsonb) to authenticated;
