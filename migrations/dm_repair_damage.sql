-- Active, DM-inflicted repair faults have damage effects of their own.
-- Legacy salvage repairs still restore their existing instance-level overrides.
alter table public.upgrade_definitions
  add column if not exists damage_effects jsonb
  check (damage_effects is null or jsonb_typeof(damage_effects) = 'array');
alter table public.construction_projects
  add column if not exists damage_effects jsonb
  check (damage_effects is null or jsonb_typeof(damage_effects) = 'array');

create or replace function workshop_private.list_repair_definitions(p_team uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not workshop_private.is_team_dm(p_team) then
    raise exception 'Only the DM can view inactive repair options.' using errcode='42501';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(u) order by u.name, u.id)
    from public.upgrade_definitions u where u.action_type='repair'), '[]'::jsonb);
end $$;

create or replace function workshop_private.damage_repair(
  p_team uuid, p_component uuid, p_repair uuid, p_existing boolean, p_card uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_c public.components%rowtype;
  v_d public.component_definitions%rowtype;
  v_p public.construction_projects%rowtype;
  v_u public.upgrade_definitions%rowtype;
  v_damage jsonb;
  v_id uuid;
begin
  if not workshop_private.is_team_dm(p_team) then
    raise exception 'Only the DM can damage a repairable feature.' using errcode='42501';
  end if;
  if p_existing is null then raise exception 'Choose a repair.'; end if;

  -- Match the repair-result lock order on returning faults (project then component).
  if p_existing then
    select p.* into v_p from public.construction_projects p
      join public.components c on c.id=p.component_id
      where p.id=p_repair and p.action_type='repair' and c.id=p_component
        and (c.team_id=p_team or (c.state='unclaimed' and c.card_token=p_card
          and c.is_prototype=(select is_prototype from public.teams where id=p_team)))
      for update of p;
    if not found then raise exception 'Repair not found on this component.'; end if;
    if v_p.status in ('available','in_progress') then return v_p.id; end if;
    if v_p.status<>'completed' then raise exception 'This repair cannot be re-opened.'; end if;
  end if;
  select c.* into v_c from public.components c where c.id=p_component
    and c.state in ('unclaimed','storage','workshop','installed','attached')
    and (c.team_id=p_team or (c.state='unclaimed' and c.card_token=p_card
      and c.is_prototype=(select is_prototype from public.teams where id=p_team)))
    for update;
  if not found then raise exception 'Choose a physical component in your workshop or a valid discovery card.'; end if;

  if p_existing then
    update public.construction_projects set status='available',progress=0,resources_paid=false,completed_at=null
      where id=v_p.id;
    return v_p.id;
  end if;

  select * into v_d from public.component_definitions where id=v_c.definition_id;
  select * into v_u from public.upgrade_definitions u
    where u.id=p_repair and u.action_type='repair'
      and (u.component_definition_id=v_d.id or
        (u.component_definition_id is null and u.compatibility<>'{}'::jsonb
         and workshop_private.matches_component_compatibility(u.compatibility,v_d.category,v_d.subcategory,v_d.magical,v_d.tags)));
  if not found then raise exception 'That repair is not applicable to this component.'; end if;

  -- A lock on the component serializes new faults. A repeated click must not reset work.
  select id into v_id from public.construction_projects
    where component_id=v_c.id and action_type='repair'
      and (upgrade_definition_id=v_u.id or name=v_u.name)
    order by created_at limit 1;
  if found then return v_id; end if;

  -- Definitions may describe an explicit damage effect. Otherwise invert numeric repairs.
  if v_u.damage_effects is not null then
    v_damage:=v_u.damage_effects;
  elsif not exists(select 1 from jsonb_array_elements(v_u.effects) e
                   where e->>'op' is distinct from 'add' or jsonb_typeof(e->'value') is distinct from 'number') then
    select coalesce(jsonb_agg(jsonb_set(e.value,'{value}',to_jsonb(-(e.value->>'value')::numeric)) order by e.ord),'[]'::jsonb)
      into v_damage from jsonb_array_elements(v_u.effects) with ordinality e(value,ord);
  else
    raise exception 'This repair needs an explicit damage effect before it can be inflicted on an undamaged component.';
  end if;

  insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,
    effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,
    status,progress,resources_paid)
  values(v_c.id,v_u.id,v_u.name,'repair',v_u.description,v_u.effects,v_damage,
    v_u.scrap_cost,v_u.oil_cost,v_u.crystal_cost,v_u.required_progress,v_u.dc,'available',0,false)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.list_repair_definitions(p_team uuid)
returns jsonb language sql stable set search_path = '' as $$
  select workshop_private.list_repair_definitions(p_team)
$$;
create or replace function public.damage_repair(p_team uuid,p_component uuid,p_repair uuid,p_existing boolean,p_card uuid default null)
returns uuid language sql set search_path = '' as $$
  select workshop_private.damage_repair(p_team,p_component,p_repair,p_existing,p_card)
$$;

revoke all on function workshop_private.list_repair_definitions(uuid) from public,anon,authenticated;
revoke all on function workshop_private.damage_repair(uuid,uuid,uuid,boolean,uuid) from public,anon,authenticated;
revoke all on function public.list_repair_definitions(uuid) from public,anon,authenticated;
revoke all on function public.damage_repair(uuid,uuid,uuid,boolean,uuid) from public,anon,authenticated;
grant execute on function workshop_private.list_repair_definitions(uuid) to authenticated;
grant execute on function workshop_private.damage_repair(uuid,uuid,uuid,boolean,uuid) to authenticated;
grant execute on function public.list_repair_definitions(uuid) to authenticated;
grant execute on function public.damage_repair(uuid,uuid,uuid,boolean,uuid) to authenticated;

-- Share the same ordered list of active effects with server-side stat checks.
create or replace function workshop_private.active_component_effects(p_component uuid)
returns table(effect jsonb, phase integer, occurred timestamptz, project_id uuid, effect_order bigint)
language sql stable set search_path = '' as $$
  select e.value,0,p.completed_at,p.id,e.ord
  from public.construction_projects p cross join lateral jsonb_array_elements(p.effects) with ordinality e(value,ord)
  where p.component_id=p_component and p.status='completed'
    and not (p.action_type='repair' and p.damage_effects is not null)
  union all
  select e.value,1,p.created_at,p.id,e.ord
  from public.construction_projects p cross join lateral jsonb_array_elements(p.damage_effects) with ordinality e(value,ord)
  where p.component_id=p_component and p.action_type='repair' and p.status in ('available','in_progress')
$$;
revoke all on function workshop_private.active_component_effects(uuid) from public,anon,authenticated;
grant execute on function workshop_private.active_component_effects(uuid) to authenticated;
CREATE OR REPLACE FUNCTION workshop_private.station_capacity(p_station uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v integer; e jsonb;
begin
 select coalesce((c.stats_overrides->>'operator_capacity')::int,(d.stats->>'operator_capacity')::int,1) into v from public.components c join public.component_definitions d on d.id=c.definition_id where c.id=p_station;
 for e in select a.effect from workshop_private.active_component_effects(p_station) a where a.effect->>'path'='stats.operator_capacity' order by a.phase,a.occurred,a.project_id,a.effect_order loop
  if e->>'op'='set' then v:=(e->>'value')::int; elsif e->>'op'='add' then v:=v+(e->>'value')::int; end if;
 end loop;
 return greatest(1,v);
end $function$;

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
  if not found or v_c.state not in ('installed','workshop') then raise exception 'Select a wheel assembly mounted or in the workshop.'; end if;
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
  if not found or v_c.state not in ('installed','workshop') then raise exception 'Select a wheel assembly mounted or in the workshop.'; end if;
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

