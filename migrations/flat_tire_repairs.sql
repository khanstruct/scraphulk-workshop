-- Damage descriptions are the names of their corresponding repair projects.
with renames(old_name,new_name) as (values
 ('Adjust Misaligned Sight','Misaligned Sight'),
 ('Realign Barrel','Misaligned Barrel'),
 ('Realign Mount','Misaligned Mount'),
 ('Repair Cracked Crossbeam','Cracked Crossbeam'),
 ('Replace Damaged Axle','Damaged Axle'),
 ('Replace Split Beams','Split Beams'),
 ('Restore Broken Braces','Broken Braces'),
 ('Restore Broken Launching Assembly','Broken Launching Assembly'),
 ('Restore Broken Mount','Broken Mount'),
 ('Restore Broken Rims','Broken Rims'),
 ('Restore Pressure Chamber','Cracked Pressure Chamber'),
 ('Restore Seized Hubs','Seized Hubs')
)
update public.upgrade_definitions u set name=r.new_name from renames r
where u.action_type='repair' and u.name=r.old_name;

with renames(old_name,new_name) as (values
 ('Adjust Misaligned Sight','Misaligned Sight'),
 ('Realign Barrel','Misaligned Barrel'),
 ('Realign Mount','Misaligned Mount'),
 ('Repair Cracked Crossbeam','Cracked Crossbeam'),
 ('Replace Damaged Axle','Damaged Axle'),
 ('Replace Split Beams','Split Beams'),
 ('Restore Broken Braces','Broken Braces'),
 ('Restore Broken Launching Assembly','Broken Launching Assembly'),
 ('Restore Broken Mount','Broken Mount'),
 ('Restore Broken Rims','Broken Rims'),
 ('Restore Pressure Chamber','Cracked Pressure Chamber'),
 ('Restore Seized Hubs','Seized Hubs')
)
update public.construction_projects p set name=r.new_name from renames r
where p.action_type='repair' and p.name=r.old_name;

-- A tire's checked slot is the single source of truth for its damage.
-- Support count-only older wheel records as well as individually checked slots.
create or replace function workshop_private.flat_tire_slots(p_component uuid)
returns integer[] language plpgsql stable set search_path='' as $$
declare
  v_c public.components%rowtype;
  v_d public.component_definitions%rowtype;
  v_count integer;
  v_slots integer[];
  v_effect jsonb;
begin
  select * into v_c from public.components where id=p_component;
  if not found then return '{}'::integer[]; end if;
  select * into v_d from public.component_definitions where id=v_c.definition_id;
  if v_d.subcategory<>'wheels' or v_d.kind='modifier' then return '{}'::integer[]; end if;
  v_count:=coalesce((v_c.stats_overrides->>'tire_count')::integer,(v_d.stats->>'tire_count')::integer,0);
  for v_effect in select a.effect from workshop_private.active_component_effects(v_c.id) a
    where a.effect->>'path'='stats.tire_count' order by a.phase,a.occurred,a.project_id,a.effect_order
  loop
    if v_effect->>'op'='add' then v_count:=v_count+(v_effect->>'value')::integer;
    elsif v_effect->>'op'='set' then v_count:=(v_effect->>'value')::integer; end if;
  end loop;
  if v_count<=0 then return '{}'::integer[]; end if;
  if jsonb_typeof(v_c.stats_overrides->'flat_tire_slots')='array' then
    select coalesce(array_agg(distinct x::integer order by x::integer),'{}'::integer[]) into v_slots
    from jsonb_array_elements_text(v_c.stats_overrides->'flat_tire_slots') x where x::integer between 1 and v_count;
  else
    select coalesce(array_agg(i),'{}'::integer[]) into v_slots
    from generate_series(1,least(v_count,greatest(0,coalesce((v_c.stats_overrides->>'flat_tires')::integer,0)))) i;
  end if;
  return v_slots;
end $$;
revoke all on function workshop_private.flat_tire_slots(uuid) from public,anon,authenticated;
grant execute on function workshop_private.flat_tire_slots(uuid) to authenticated;

-- A flat requires one progress, so a successful check clears that slot directly.
-- No separate construction row or duplicated tire condition is needed.
create or replace function workshop_private.repair_flat_tire(p_team uuid,p_component uuid,p_tire integer,p_outcome text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_c public.components%rowtype;
  v_slots integer[];
  v_cost integer;
  v_gain integer;
  v_t public.teams%rowtype;
begin
  perform workshop_private.require_member(p_team);
  if p_tire is null or p_tire<1 or p_outcome is null or p_outcome not in ('nat1','failure','success','nat20') then
    raise exception 'Choose a flat tire and a valid construction check result.';
  end if;
  select * into v_c from public.components where id=p_component and team_id=p_team and state='workshop' for update;
  if not found then raise exception 'Move the wheel assembly to the Workshop before repairing a tire.'; end if;
  v_slots:=workshop_private.flat_tire_slots(p_component);
  if not (p_tire=any(v_slots)) then raise exception 'That tire is not flat anymore.'; end if;
  v_cost:=case when p_outcome='failure' then 0 else 1 end;
  v_gain:=case when p_outcome='success' then 1 when p_outcome='nat20' then 2 else 0 end;
  select * into v_t from public.teams where id=p_team for update;
  if v_t.scrap<v_cost then raise exception 'Not enough Scrap for this attempt.'; end if;
  update public.teams set scrap=scrap-v_cost where id=p_team;
  if v_gain>0 then
    v_slots:=array_remove(v_slots,p_tire);
    update public.components
      set stats_overrides=jsonb_set(jsonb_set(coalesce(stats_overrides,'{}'::jsonb),'{flat_tire_slots}',to_jsonb(v_slots),true),
        '{flat_tires}',to_jsonb(cardinality(v_slots)),true)
      where id=v_c.id;
  end if;
  return jsonb_build_object('completed',v_gain>0,'progress',least(1,v_gain),'required',1,'gained',v_gain,
    'scrap_spent',v_cost,'oil_spent',0,'crystals_spent',0,'remaining_flats',cardinality(v_slots));
end $$;
create or replace function public.repair_flat_tire(p_team uuid,p_component uuid,p_tire integer,p_outcome text)
returns jsonb language sql set search_path='' as $$
  select workshop_private.repair_flat_tire(p_team,p_component,p_tire,p_outcome)
$$;
revoke all on function workshop_private.repair_flat_tire(uuid,uuid,integer,text) from public,anon,authenticated;
revoke all on function public.repair_flat_tire(uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function workshop_private.repair_flat_tire(uuid,uuid,integer,text) to authenticated;
grant execute on function public.repair_flat_tire(uuid,uuid,integer,text) to authenticated;
CREATE OR REPLACE FUNCTION workshop_private.salvage_quote(p_component uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with basis as (
 select d.salvage_dc as dc, (d.category='power' and d.subcategory='engine') as registered_engine,
 coalesce(u.scrap_cost*u.required_progress,d.salvage_scrap_basis) as scrap,
 coalesce(u.oil_cost*u.required_progress,d.salvage_oil_basis) as oil,
 coalesce(u.crystal_cost*u.required_progress,d.salvage_crystal_basis) as crystals,
 (select count(*)::integer from public.construction_projects p where p.component_id=c.id and p.action_type='repair' and p.status in ('available','in_progress')) + cardinality(workshop_private.flat_tire_slots(c.id)) as repairs,
 exists(select 1 from public.components a where a.parent_component_id=c.id) as blocked
 from public.components c join public.component_definitions d on d.id=c.definition_id
 left join public.upgrade_definitions u on u.component_definition_id=d.id and u.is_blueprint
 where c.id=p_component
 )
 select jsonb_build_object('dc',dc,'configured',not registered_engine and scrap is not null and oil is not null and crystals is not null, 'registered_engine',registered_engine,
 'repairs_needed',repairs,'blocked',blocked,
 'outcomes',jsonb_build_object(
 'nat1',jsonb_build_object('scrap',0,'oil',0,'conduit_crystals',0),
 'failure',jsonb_build_object('scrap',greatest(0,scrap/2-repairs),'oil',0,'conduit_crystals',0),
 'success',jsonb_build_object('scrap',scrap/2,'oil',oil/2,'conduit_crystals',crystals/2),
 'nat20',jsonb_build_object('scrap',scrap,'oil',oil,'conduit_crystals',crystals)))
 from basis
$function$;

CREATE OR REPLACE FUNCTION workshop_private.set_flat_tire(p_team uuid, p_component uuid, p_tire integer, p_flat boolean)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c public.components%rowtype;
  v_d public.component_definitions%rowtype;
  v_count integer;
  v_slots integer[];
  v_effect jsonb;
begin
  perform workshop_private.require_engineer(p_team);
  if p_tire is null or p_flat is null then raise exception 'Choose a tire and its condition.'; end if;
  select * into v_c from public.components where id=p_component and team_id=p_team for update;
  if not found or v_c.state<>'installed' then raise exception 'Select a mounted wheel assembly to change a tire checkbox.'; end if;
  select * into v_d from public.component_definitions where id=v_c.definition_id;
  if v_d.subcategory<>'wheels' or v_d.kind='modifier' then raise exception 'This component does not have tires.'; end if;
  v_count:=coalesce((v_c.stats_overrides->>'tire_count')::integer,(v_d.stats->>'tire_count')::integer,0);
  for v_effect in select a.effect from workshop_private.active_component_effects(v_c.id) a where a.effect->>'path'='stats.tire_count' order by a.phase,a.occurred,a.project_id,a.effect_order
  loop
    if v_effect->>'op'='add' then v_count:=v_count+(v_effect->>'value')::integer;
    elsif v_effect->>'op'='set' then v_count:=(v_effect->>'value')::integer; end if;
  end loop;
  if v_count<=0 or p_tire not between 1 and v_count then raise exception 'This tire does not exist on the assembly.'; end if;
  if jsonb_typeof(v_c.stats_overrides->'flat_tire_slots')='array' then
    select coalesce(array_agg(distinct x::integer order by x::integer),'{}'::integer[]) into v_slots
    from jsonb_array_elements_text(v_c.stats_overrides->'flat_tire_slots') x
    where x::integer between 1 and v_count;
  else
    select coalesce(array_agg(i),'{}'::integer[]) into v_slots
    from generate_series(1,least(v_count,greatest(0,coalesce((v_c.stats_overrides->>'flat_tires')::integer,0)))) i;
  end if;
  if p_flat and not(p_tire=any(v_slots)) then v_slots:=array_append(v_slots,p_tire);
  elsif not p_flat then v_slots:=array_remove(v_slots,p_tire); end if;
  select coalesce(array_agg(i order by i),'{}'::integer[]) into v_slots from unnest(v_slots) i;
  update public.components set stats_overrides=jsonb_set(jsonb_set(coalesce(stats_overrides,'{}'::jsonb),'{flat_tire_slots}',to_jsonb(v_slots),true),'{flat_tires}',to_jsonb(cardinality(v_slots)),true)
    where id=v_c.id;
  return cardinality(v_slots);
end $function$;
CREATE OR REPLACE FUNCTION workshop_private.record_flat_tire(p_team uuid, p_component uuid, p_delta integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_c public.components%rowtype;
  v_d public.component_definitions%rowtype;
  v_count integer;
  v_current integer;
  v_new integer;
  v_effect jsonb;
begin
  perform workshop_private.require_engineer(p_team);
  if p_delta is null or p_delta not in (-1,1) then raise exception 'Record or clear one flat tire at a time.'; end if;
  select * into v_c from public.components where id=p_component and team_id=p_team for update;
  if not found or v_c.state<>'installed' then raise exception 'Select a mounted wheel assembly.'; end if;
  select * into v_d from public.component_definitions where id=v_c.definition_id;
  if v_d.subcategory<>'wheels' or v_d.kind='modifier' then raise exception 'This component does not have tires.'; end if;
  v_count:=coalesce((v_c.stats_overrides->>'tire_count')::integer,(v_d.stats->>'tire_count')::integer,0);
  -- Respect a completed construction upgrade that changes the assembly's tire count.
  for v_effect in select a.effect from workshop_private.active_component_effects(v_c.id) a where a.effect->>'path'='stats.tire_count' order by a.phase,a.occurred,a.project_id,a.effect_order
  loop
    if v_effect->>'op'='add' then v_count:=v_count+(v_effect->>'value')::integer;
    elsif v_effect->>'op'='set' then v_count:=(v_effect->>'value')::integer; end if;
  end loop;
  if v_count<=0 then raise exception 'This wheel assembly has no configured tire count.'; end if;
  v_current:=least(v_count,greatest(0,coalesce((v_c.stats_overrides->>'flat_tires')::integer,0)));
  v_new:=least(v_count,greatest(0,v_current+p_delta));
  update public.components set stats_overrides=jsonb_set(coalesce(stats_overrides,'{}'::jsonb),'{flat_tires}',to_jsonb(v_new),true)
    where id=v_c.id;
  return v_new;
end $function$;
