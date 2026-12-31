-- Every current non-modifier definition has at least one DM-inflictable fault.
-- Keep the existing salvage instance effects and repair progress untouched.
with faults(component_slug,slug,name,description,effects,damage_effects,scrap,oil,crystals,progress,dc) as (values
 ('iron-tipped-lance','iron-tipped-lance-bent-tip','Bent Lance Tip','Straighten the lance and restore its effectiveness.',
  '[{"op":"add","path":"stats.attack_bonus","value":2},{"op":"add","path":"stats.damage_dice_count","value":1}]',null,1,0,0,1,12),
 ('prototype-wheels','prototype-wheels-bent-axle','Bent Axle','Straighten and lubricate the damaged axle to restore torque.',
  '[{"op":"add","path":"stats.torque","value":8}]',null,1,1,0,2,14),
 ('reinforced-wooden-wheels','reinforced-wooden-wheels-damaged-axle','Damaged Axle','Restore the damaged wheel assembly’s torque.',
  '[{"op":"add","path":"stats.torque","value":9}]',null,1,1,0,2,12),
 ('prototype-battery','prototype-battery-cracked-reservoir','Cracked Energy Reservoir','Seal the reservoir to restore energy storage capacity.',
  '[{"op":"add","path":"stats.energy_capacity","value":3}]',null,1,1,0,1,13),
 ('prototype-engine','prototype-engine-warped-gyroscopic-ring','Warped Gyroscopic Ring','Restore the gyroscopic ring’s alignment and engine efficiency.',
  '[{"op":"add","path":"stats.efficiency","value":1}]',null,2,1,0,2,16),
 ('prototype-plating','prototype-plating-buckled-plating','Buckled Plating','Straighten and reinforce the damaged armor plates.',
  '[{"op":"add","path":"stats.ac_bonus","value":1},{"op":"add","path":"hp","value":5}]',null,2,0,0,2,13),
 ('prototype-chassis','prototype-chassis-sheared-rivets','Sheared Rivets','Restore the frame’s structural strength and load-bearing capacity.',
  '[{"op":"add","path":"hp","value":20},{"op":"add","path":"stats.weight_capacity","value":8}]',null,2,0,0,2,14),
 ('scavenged-iron-plating','scavenged-iron-plating-cracked-plate','Cracked Plate','Patch the fractured plating and restore protection.',
  '[{"op":"add","path":"stats.ac_bonus","value":1},{"op":"add","path":"hp","value":4}]',null,1,0,0,1,12),
 ('prototype-station','prototype-station-jammed-controls','Jammed Controls','Restore operation of the disabled control bench.',
  '[{"op":"set","path":"is_functional","value":true}]',
  '[{"op":"set","path":"is_functional","value":false}]',1,1,0,1,13),
 ('makeshift-operator-seat','makeshift-operator-seat-broken-control-lever','Broken Control Lever','Restore operation of the disabled operator seat.',
  '[{"op":"set","path":"is_functional","value":true}]',
  '[{"op":"set","path":"is_functional","value":false}]',1,0,0,1,11)
)
insert into public.upgrade_definitions(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select f.slug,f.name,'repair',d.id,'{}'::jsonb,f.description,f.effects::jsonb,f.damage_effects::jsonb,
 f.scrap,f.oil,f.crystals,f.progress,f.dc,d.is_prototype,false,false
from faults f join public.component_definitions d on d.slug=f.component_slug and d.kind='device'
on conflict (slug) do nothing;

-- A new fault may disable a device through its active effects. Respect the
-- same operational state used by the UI when assigning controls and mounting.
create or replace function workshop_private.component_is_operational(p_component uuid)
returns boolean language plpgsql stable set search_path='' as $$
declare v_ok boolean; v_effect jsonb;
begin
 select is_functional into v_ok from public.components where id=p_component;
 if not found then return false; end if;
 for v_effect in select a.effect from workshop_private.active_component_effects(p_component) a
   where a.effect->>'path'='is_functional' and a.effect->>'op'='set'
   order by a.phase,a.occurred,a.project_id,a.effect_order
 loop
   v_ok:=coalesce((v_effect->>'value')::boolean,false);
 end loop;
 return coalesce(v_ok,false);
end $$;
revoke all on function workshop_private.component_is_operational(uuid) from public,anon,authenticated;
grant execute on function workshop_private.component_is_operational(uuid) to authenticated;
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
  if v_c.state='attached' and v_d.slug='station-coupler' then
    select * into v_parent from public.components where id=v_c.parent_component_id;
    if cardinality(v_parent.coupled_links)>=workshop_private.station_couplers(v_parent.id) then raise exception 'Unlink a shared component before removing this Coupler.'; end if;
  end if;
  if p_destination='installed' then
    if v_d.subcategory='operator_station' and cardinality(v_c.operator_ids)=0 then raise exception 'Assign an operator before installing this station.'; end if;
    if v_d.kind='modifier' then raise exception 'Attach a modifier to a compatible device instead.'; end if;
    if not workshop_private.component_is_operational(v_c.id) then raise exception 'Finish fabrication or repair before installing this device.'; end if;
    if v_d.subcategory in ('chassis','engine') and exists (
      select 1 from public.components c join public.component_definitions d on d.id=c.definition_id
      where c.team_id=p_team and c.state='installed' and d.subcategory=v_d.subcategory
    ) then raise exception 'Remove the existing % first.',v_d.subcategory; end if;
  end if;
  update public.components set state=p_destination,parent_component_id=null,modifier_slot=null,operator_ids=case when p_destination='installed' then operator_ids else '{}'::uuid[] end,station_links=case when p_destination='installed' then station_links else '{}'::text[] end,coupled_links=case when p_destination='installed' then coupled_links else '{}'::text[] end where id=v_c.id;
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

CREATE OR REPLACE FUNCTION workshop_private.set_station_operators(p_team uuid, p_station uuid, p_operators uuid[], p_install boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_c public.components%rowtype; v_d public.component_definitions%rowtype; v_count int;
begin
 perform workshop_private.require_member(p_team);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_team::text,0));
 select * into v_c from public.components where id=p_station and team_id=p_team for update;
 if not found then raise exception 'Station not found in your workshop.'; end if;
 select * into v_d from public.component_definitions where id=v_c.definition_id;
 if v_d.kind<>'device' or v_d.subcategory<>'operator_station' or not workshop_private.component_is_operational(v_c.id) or (p_install is true and v_c.state<>'workshop') or (p_install is not true and v_c.state<>'installed') then raise exception 'Choose a ready operator station in the Workshop or mounted on your hulk.'; end if;
 v_count:=coalesce(cardinality(p_operators),0);
 if v_count<1 or v_count>workshop_private.station_capacity(p_station) or v_count<>(select count(distinct x) from unnest(p_operators) x) then raise exception 'Choose a different crew member for each occupied seat.'; end if;
 if v_count<>(select count(*) from public.team_members m where m.team_id=p_team and m.role='player' and m.user_id=any(p_operators)) then raise exception 'Only registered player profiles can occupy a station.'; end if;
 if exists(select 1 from public.components c where c.team_id=p_team and c.state='installed' and c.id<>p_station and c.operator_ids && p_operators) then raise exception 'One of those operators already has a mounted station.'; end if;
 update public.components set operator_ids=p_operators where id=p_station;
 if p_install is true then perform workshop_private.move_component(p_team,p_station,'installed'); end if;
 return p_station;
end $function$;

CREATE OR REPLACE FUNCTION workshop_private.set_station_link(p_team uuid, p_station uuid, p_target text, p_link boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_c public.components%rowtype; v_shared boolean;
begin
 perform workshop_private.require_member(p_team);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_team::text,0));
 select c.* into v_c from public.components c join public.component_definitions d on d.id=c.definition_id where c.id=p_station and c.team_id=p_team and c.state='installed' and workshop_private.component_is_operational(c.id) and d.kind='device' and d.subcategory='operator_station' for update of c;
 if not found then raise exception 'Choose a mounted functional operator station.'; end if;
 if p_link is not true then
  update public.components set station_links=array_remove(station_links,p_target),coupled_links=array_remove(coupled_links,p_target) where id=p_station;
  perform workshop_private.promote_station_link(p_team,p_target);
  return p_station;
 end if;
 if p_target is null then raise exception 'Choose a mounted action.'; end if;
 if p_target=any(v_c.station_links) then return p_station; end if;
 if p_target='movement' then
  if not exists(select 1 from public.components c join public.component_definitions d on d.id=c.definition_id where c.team_id=p_team and c.state='installed' and workshop_private.component_is_operational(c.id) and d.kind='device' and d.category='movement') then raise exception 'No mounted locomotion.'; end if;
 else
  if not exists(select 1 from public.components c join public.component_definitions d on d.id=c.definition_id where c.id::text=p_target and c.team_id=p_team and c.state='installed' and workshop_private.component_is_operational(c.id) and d.kind='device' and d.category<>'movement' and d.subcategory<>'operator_station' and (d.category in ('melee','ranged') or nullif(coalesce(c.stats_overrides->>'action_description',d.stats->>'action_description'),'') is not null or exists(select 1 from public.construction_projects p cross join lateral jsonb_array_elements(p.effects) e where p.component_id=c.id and p.status='completed' and e->>'path'='stats.action_description'))) then raise exception 'Choose an available mounted action component.'; end if;
 end if;
 v_shared:=exists(select 1 from public.components c where c.team_id=p_team and c.state='installed' and c.id<>p_station and p_target=any(c.station_links));
 if v_shared and cardinality(v_c.coupled_links)>=workshop_private.station_couplers(p_station) then raise exception 'Attach an available Coupler to share this action.'; end if;
 update public.components set station_links=array_append(station_links,p_target),coupled_links=case when v_shared then array_append(coupled_links,p_target) else coupled_links end where id=p_station;
 return p_station;
end $function$;


-- Fail this catalogue migration if a current device still has no usable option.
do $$
declare missing_names text;
begin
 select string_agg(d.name,', ' order by d.name) into missing_names
 from public.component_definitions d
 where d.kind='device' and not exists (
  select 1 from public.upgrade_definitions u
  where u.action_type='repair'
    and (u.component_definition_id=d.id or
      (u.component_definition_id is null and u.compatibility<>'{}'::jsonb
       and workshop_private.matches_component_compatibility(u.compatibility,d.category,d.subcategory,d.magical,d.tags)))
    and (u.damage_effects is not null or not exists(
      select 1 from jsonb_array_elements(u.effects) e
      where e->>'op' is distinct from 'add' or jsonb_typeof(e->'value') is distinct from 'number'))
 );
 if missing_names is not null then raise exception 'Devices missing a damage option: %',missing_names; end if;
end $$;
