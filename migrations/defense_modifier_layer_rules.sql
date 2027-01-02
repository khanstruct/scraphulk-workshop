-- Count only layers provided by the host and a currently attached, ready modifier.
create or replace function workshop_private.protective_layer_count(p_component uuid)
returns integer language sql stable set search_path='' as $$
 select case when base_count>0 then base_count+
   (select count(*)::integer from public.components m join public.component_definitions md on md.id=m.definition_id
    where m.parent_component_id=c.id and m.team_id=c.team_id and m.state='attached' and m.is_functional
      and md.slug='additional-protective-layer' and md.kind='modifier')
   else 0 end
 from public.components c join public.component_definitions d on d.id=c.definition_id
 cross join lateral (select coalesce(((coalesce(d.stats,'{}'::jsonb)||coalesce(c.stats_overrides,'{}'::jsonb))->>'protection_slots')::integer,0) as base_count) b
 where c.id=p_component
$$;
revoke all on function workshop_private.protective_layer_count(uuid) from public,anon,authenticated;
grant execute on function workshop_private.protective_layer_count(uuid) to authenticated;

CREATE OR REPLACE FUNCTION workshop_private.set_protective_damage(p_team uuid, p_component uuid, p_layer integer, p_spent boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_c public.components%rowtype;
 v_d public.component_definitions%rowtype;
 v_u public.upgrade_definitions%rowtype;
 v_p public.construction_projects%rowtype;
 v_count integer;
begin
 perform workshop_private.require_engineer(p_team);
 if p_layer is null or p_spent is null then raise exception 'Choose a protective layer and its condition.'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_team::text,0));
 select c.* into v_c from public.components c where c.id=p_component and c.team_id=p_team and c.state='installed';
 if not found then raise exception 'Select a mounted protective component.'; end if;
 select * into v_d from public.component_definitions where id=v_c.definition_id;
 if v_d.category<>'defense' or v_d.subcategory<>'countermeasure' or v_d.kind<>'device' then raise exception 'This is not a protective component.'; end if;
 v_count:=workshop_private.protective_layer_count(v_c.id);
 if p_layer not between 1 and v_count then raise exception 'This protective layer does not exist.'; end if;
 select * into v_u from public.upgrade_definitions where component_definition_id=v_d.id and action_type='repair' and slug=v_d.slug||'-spent-layer-'||p_layer;
 if not found then raise exception 'This layer has no configured repair.'; end if;
 -- Match the regular repair-result lock order (project, then component).
 select * into v_p from public.construction_projects where component_id=p_component and upgrade_definition_id=v_u.id and action_type='repair' order by created_at limit 1 for update;
 select * into v_c from public.components where id=p_component and team_id=p_team and state='installed' for update;
 if not found then raise exception 'Select a mounted protective component.'; end if;
 if v_p.id is null then
   -- The component lock serializes concurrent first-time damage creation.
   select * into v_p from public.construction_projects where component_id=p_component and upgrade_definition_id=v_u.id and action_type='repair' order by created_at limit 1;
 end if;
 if p_spent then
   if v_p.id is null then
     insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,status,progress,resources_paid)
     values(v_c.id,v_u.id,v_u.name,'repair',v_u.description,v_u.effects,v_u.damage_effects,v_u.scrap_cost,v_u.oil_cost,v_u.crystal_cost,v_u.required_progress,v_u.dc,'available',0,false);
   elsif v_p.status='completed' then
     update public.construction_projects set status='available',progress=0,resources_paid=false,completed_at=null where id=v_p.id;
   end if;
 elsif v_p.id is not null and v_p.status in ('available','in_progress') then
   -- An engineer may correct a checked condition while mounted.
   update public.construction_projects set status='completed',progress=required_progress,resources_paid=true,completed_at=now() where id=v_p.id;
 end if;
 return p_spent;
end $function$;

CREATE OR REPLACE FUNCTION workshop_private.component_is_operational(p_component uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare v_ok boolean; v_effect jsonb; v_sub text; v_stats jsonb; v_count integer; v_ruptured integer;
begin
 select c.is_functional,d.subcategory,coalesce(d.stats,'{}'::jsonb)||coalesce(c.stats_overrides,'{}'::jsonb)
 into v_ok,v_sub,v_stats from public.components c join public.component_definitions d on d.id=c.definition_id where c.id=p_component;
 if not found then return false; end if;
 for v_effect in select a.effect from workshop_private.active_component_effects(p_component) a
 where (a.effect->>'path'='is_functional' or (v_sub='balloon' and a.effect->>'path' ~ '^stats\.balloon_[0-9]+_ruptured$') or (v_sub='countermeasure' and a.effect->>'path' ~ '^stats\.protection_[0-9]+_spent$'))
 and a.effect->>'op'='set' order by a.phase,a.occurred,a.project_id,a.effect_order
 loop
  if v_effect->>'path'='is_functional' then v_ok:=coalesce((v_effect->>'value')::boolean,false);
  else v_stats:=jsonb_set(v_stats,array[split_part(v_effect->>'path','.',2)],v_effect->'value',true);
  end if;
 end loop;
 if v_sub='balloon' then
  v_count:=greatest(1,coalesce((v_stats->>'balloon_count')::integer,1));
  select count(*) into v_ruptured from generate_series(1,v_count) i where coalesce((v_stats->>('balloon_'||i||'_ruptured'))::boolean,false);
  if v_ruptured>=v_count then return false; end if;
 end if;
 if v_sub='countermeasure' and coalesce((v_stats->>'protection_slots')::integer,0)>0 then
  v_count:=workshop_private.protective_layer_count(p_component);
  select count(*) into v_ruptured from generate_series(1,v_count) i where coalesce((v_stats->>('protection_'||i||'_spent'))::boolean,false);
  if v_ruptured>=v_count then return false; end if;
 end if;
 return coalesce(v_ok,false);
end $function$;

CREATE OR REPLACE FUNCTION workshop_private.move_component(p_team uuid, p_component uuid, p_destination text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_c public.components%rowtype; v_d public.component_definitions%rowtype; v_target text; v_parent public.components%rowtype;
begin
  perform workshop_private.require_member(p_team);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_team::text,0));
  select * into v_c from public.components where id=p_component and team_id=p_team for update;
  if not found then raise exception 'Component not found in your workshop.'; end if;
  if v_c.state=p_destination then return v_c.id; end if;
  if not ((v_c.state='storage' and p_destination='workshop') or
          (v_c.state='workshop' and p_destination in ('storage','installed')) or
          (v_c.state='installed' and p_destination in ('storage','workshop')) or
          (v_c.state='attached' and p_destination in ('storage','workshop'))) then
    raise exception 'This component cannot be moved to that location.';
  end if;
  select * into v_d from public.component_definitions where id=v_c.definition_id;
  if v_c.state='attached' then
    select * into v_parent from public.components where id=v_c.parent_component_id and team_id=p_team for update;
    if not found or v_parent.state<>'workshop' then raise exception 'Move the component to the Workshop before removing a modifier.'; end if;
    if v_d.slug='additional-protective-layer' and exists (
      select 1 from workshop_private.active_component_effects(v_parent.id) a
      where a.effect->>'path'='stats.protection_'||workshop_private.protective_layer_count(v_parent.id)||'_spent'
        and a.effect->>'op'='set' and a.effect->'value'='true'::jsonb
    ) then raise exception 'Repair the spent additional protective layer before removing this modifier.'; end if;
    if v_d.slug='station-coupler' and cardinality(v_parent.coupled_links)>=workshop_private.station_couplers(v_parent.id) then raise exception 'Unlink a shared component before removing this Coupler.'; end if;
  end if;
  -- A mounted weapon must be removed before its supporting arm can leave.
  if v_c.state='installed' and p_destination<>'installed' and v_d.kind='device'
     and v_d.category='utility' and v_d.subcategory in ('manipulation','manipulator','arm','arms')
     and exists(select 1 from public.components c join public.component_definitions d on d.id=c.definition_id
       where c.team_id=p_team and c.state='installed' and d.kind='device' and (d.category in ('melee','ranged') or (d.category='defense' and d.subcategory='shield'))
       and c.stats_overrides->>'arm_component_id'=v_c.id::text) then
    raise exception 'Remove the weapon or shield from this arm before moving the arm.';
  end if;
  if p_destination='installed' then
    if v_d.kind='device' and (v_d.category in ('melee','ranged') or (v_d.category='defense' and v_d.subcategory='shield')) then
      if not (coalesce(v_c.stats_overrides,'{}'::jsonb) ? 'arm_component_id') then
        raise exception 'Choose where to mount this weapon or shield.';
      end if;
      if v_d.category='defense' and v_d.subcategory='shield' and v_c.stats_overrides->>'arm_component_id' is null then
        raise exception 'Shields require an available mounted arm.';
      end if;
      if v_c.stats_overrides->>'arm_component_id' is not null then
        perform 1 from public.components c join public.component_definitions d on d.id=c.definition_id
          where c.team_id=p_team and c.state='installed' and c.id::text=v_c.stats_overrides->>'arm_component_id'
          and d.kind='device' and d.category='utility' and d.subcategory in ('manipulation','manipulator','arm','arms')
          and workshop_private.component_is_operational(c.id) for update of c;
        if not found then raise exception 'Choose a mounted, operational arm.'; end if;
        if exists(select 1 from public.components c join public.component_definitions d on d.id=c.definition_id
          where c.team_id=p_team and c.state='installed' and c.id<>v_c.id
          and d.kind='device' and (d.category in ('melee','ranged') or (d.category='defense' and d.subcategory='shield'))
          and c.stats_overrides->>'arm_component_id'=v_c.stats_overrides->>'arm_component_id') then
          raise exception 'That arm already has a weapon or shield. Choose another mount.';
        end if;
      end if;
    end if;
    if v_d.subcategory='operator_station' and cardinality(v_c.operator_ids)=0 then raise exception 'Assign an operator before installing this station.'; end if;
    if v_d.kind='modifier' then raise exception 'Attach a modifier to a compatible device instead.'; end if;
    if not workshop_private.component_is_operational(v_c.id) then raise exception 'Finish fabrication or repair before installing this device.'; end if;
    if v_d.subcategory in ('chassis','engine') and exists (
      select 1 from public.components c join public.component_definitions d on d.id=c.definition_id
      where c.team_id=p_team and c.state='installed' and d.subcategory=v_d.subcategory
    ) then raise exception 'Remove the existing % first.',v_d.subcategory; end if;
  end if;
  update public.components set state=p_destination,parent_component_id=null,modifier_slot=null,stats_overrides=case when v_d.kind='device' and (v_d.category in ('melee','ranged') or (v_d.category='defense' and v_d.subcategory='shield')) and p_destination<>'installed' then coalesce(stats_overrides,'{}'::jsonb)-'arm_component_id' else stats_overrides end,operator_ids=case when p_destination='installed' then operator_ids else '{}'::uuid[] end,station_links=case when p_destination='installed' then station_links else '{}'::text[] end,coupled_links=case when p_destination='installed' then coupled_links else '{}'::text[] end where id=v_c.id;
  if v_c.state='installed' and p_destination<>'installed' then
    if v_d.subcategory='operator_station' then
      foreach v_target in array v_c.station_links loop perform workshop_private.promote_station_link(p_team,v_target); end loop;
    else
      update public.components set station_links=array_remove(station_links,v_c.id::text),coupled_links=array_remove(coupled_links,v_c.id::text) where team_id=p_team and v_c.id::text=any(station_links);
      if v_d.category='movement' and not exists(select 1 from public.components c join public.component_definitions d on d.id=c.definition_id where c.team_id=p_team and c.state='installed' and d.category='movement' and d.kind='device') then
        update public.components set station_links=array_remove(station_links,'movement'),coupled_links=array_remove(coupled_links,'movement') where team_id=p_team and 'movement'=any(station_links);
      end if;
    end if;
  end if;
  return v_c.id;
end $function$;

CREATE OR REPLACE FUNCTION workshop_private.damage_repair(p_team uuid, p_component uuid, p_repair uuid, p_existing boolean, p_card uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  -- Modifiers are never direct damage targets, even if a broad repair
  -- compatibility rule could otherwise match them.
  if exists(select 1 from public.components c join public.component_definitions d on d.id=c.definition_id
    where c.id=p_component and d.kind='modifier'
      and (c.team_id=p_team or (c.state='unclaimed' and c.card_token=p_card
        and c.is_prototype=(select is_prototype from public.teams where id=p_team)))) then
    raise exception 'Modifiers cannot be directly damaged.';
  end if;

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

  -- A repair definition for an optional layer is available only when it exists.
  if exists (
    select 1 from public.upgrade_definitions u cross join lateral jsonb_array_elements(u.effects) e
    where u.id=(case when p_existing then v_p.upgrade_definition_id else p_repair end)
      and (case when e->>'path' ~ '^stats\.protection_[0-9]+_spent$' then split_part(e->>'path','_',2)::integer else 0 end)>coalesce(workshop_private.protective_layer_count(v_c.id),0)
  ) then raise exception 'That protective layer is not fitted to this device.'; end if;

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
end $function$;

