-- A weapon's arm link is stored on its mounted instance. JSON null means
-- chassis, and the missing key means no selection has been made.
-- One mounted weapon per arm even if concurrent clients race.
create unique index if not exists components_one_weapon_per_arm
on public.components(team_id,(stats_overrides->>'arm_component_id'))
where state='installed' and stats_overrides->>'arm_component_id' is not null;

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
    if v_d.slug='station-coupler' and cardinality(v_parent.coupled_links)>=workshop_private.station_couplers(v_parent.id) then raise exception 'Unlink a shared component before removing this Coupler.'; end if;
  end if;
  -- A mounted weapon must be removed before its supporting arm can leave.
  if v_c.state='installed' and p_destination<>'installed' and v_d.kind='device'
     and v_d.category='utility' and v_d.subcategory in ('manipulator','arm','arms')
     and exists(select 1 from public.components c join public.component_definitions d on d.id=c.definition_id
       where c.team_id=p_team and c.state='installed' and d.kind='device' and d.category='melee'
       and c.stats_overrides->>'arm_component_id'=v_c.id::text) then
    raise exception 'Remove the weapon from this arm before moving the arm.';
  end if;
  if p_destination='installed' then
    if v_d.kind='device' and v_d.category='melee' then
      if not (coalesce(v_c.stats_overrides,'{}'::jsonb) ? 'arm_component_id') then
        raise exception 'Choose where to mount this melee weapon.';
      end if;
      if v_c.stats_overrides->>'arm_component_id' is not null then
        perform 1 from public.components c join public.component_definitions d on d.id=c.definition_id
          where c.team_id=p_team and c.state='installed' and c.id::text=v_c.stats_overrides->>'arm_component_id'
          and d.kind='device' and d.category='utility' and d.subcategory in ('manipulator','arm','arms')
          and workshop_private.component_is_operational(c.id) for update of c;
        if not found then raise exception 'Choose a mounted, operational arm.'; end if;
        if exists(select 1 from public.components c join public.component_definitions d on d.id=c.definition_id
          where c.team_id=p_team and c.state='installed' and c.id<>v_c.id
          and d.kind='device' and d.category='melee'
          and c.stats_overrides->>'arm_component_id'=v_c.stats_overrides->>'arm_component_id') then
          raise exception 'That arm already has a weapon. Choose another mount.';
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
  update public.components set state=p_destination,parent_component_id=null,modifier_slot=null,stats_overrides=case when v_d.kind='device' and v_d.category='melee' and p_destination<>'installed' then coalesce(stats_overrides,'{}'::jsonb)-'arm_component_id' else stats_overrides end,operator_ids=case when p_destination='installed' then operator_ids else '{}'::uuid[] end,station_links=case when p_destination='installed' then station_links else '{}'::text[] end,coupled_links=case when p_destination='installed' then coupled_links else '{}'::text[] end where id=v_c.id;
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

create or replace function workshop_private.install_melee_weapon(p_team uuid,p_component uuid,p_arm uuid)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare v_component public.components%rowtype;
begin
  perform workshop_private.require_member(p_team);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_team::text,0));
  select c.* into v_component from public.components c join public.component_definitions d on d.id=c.definition_id
    where c.id=p_component and c.team_id=p_team and c.state='workshop' and d.kind='device' and d.category='melee'
    for update of c;
  if not found then raise exception 'Choose a melee weapon in your Workshop.'; end if;
  -- The shared move function validates the selected arm, occupancy, damage,
  -- and normal installation requirements under the same transaction lock.
  update public.components set stats_overrides=coalesce(stats_overrides,'{}'::jsonb)||pg_catalog.jsonb_build_object('arm_component_id',p_arm)
    where id=p_component and team_id=p_team;
  perform workshop_private.move_component(p_team,p_component,'installed');
  return p_component;
end $function$;
revoke all on function workshop_private.install_melee_weapon(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function workshop_private.install_melee_weapon(uuid,uuid,uuid) to authenticated;

create or replace function public.install_melee_weapon(p_team uuid,p_component uuid,p_arm uuid)
returns uuid language sql security invoker set search_path to ''
as $function$ select workshop_private.install_melee_weapon(p_team,p_component,p_arm) $function$;
revoke all on function public.install_melee_weapon(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.install_melee_weapon(uuid,uuid,uuid) to authenticated;

