-- Modifier changes require the host device to be in the Workshop.
CREATE OR REPLACE FUNCTION workshop_private.assign_modifier(p_team uuid, p_modifier uuid, p_device uuid, p_slot integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_m public.components%rowtype; v_c public.components%rowtype; v_md public.component_definitions%rowtype; v_cd public.component_definitions%rowtype; v_slot integer;
begin
 perform workshop_private.require_member(p_team);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_team::text,0));
 if p_modifier=p_device then raise exception 'A component cannot attach to itself.'; end if;
 select * into v_c from public.components where id=p_device and team_id=p_team for update;
 if not found or v_c.state<>'workshop' then raise exception 'Move the component to the Workshop before attaching a modifier.'; end if;
 select * into v_m from public.components where id=p_modifier and team_id=p_team for update;
 if not found or v_m.state not in ('storage','workshop') or not v_m.is_functional then raise exception 'Choose a ready, unassigned modifier in Storage or Workshop.'; end if;
 if exists(select 1 from public.construction_projects p where p.component_id=v_m.id and p.action_type='repair' and p.status in ('available','in_progress')) then
 raise exception 'Repair the damaged modifier before attaching it.'; end if;
 select * into v_md from public.component_definitions where id=v_m.definition_id;
 select * into v_cd from public.component_definitions where id=v_c.definition_id;
 if v_md.kind<>'modifier' or v_cd.kind<>'device' then raise exception 'Modifiers can only be attached to devices.'; end if;
 if not workshop_private.matches_component_compatibility(v_md.compatibility,v_cd.category,v_cd.subcategory,v_cd.magical,v_cd.tags) then raise exception 'That modifier is incompatible with this device.'; end if;
 if v_md.slug<>'station-coupler' and exists(select 1 from public.components a where a.parent_component_id=v_c.id and a.definition_id=v_md.id) then raise exception 'That component already has this type of modifier.'; end if;
 v_slot:=p_slot;
 if v_slot is null then
  select s.slot into v_slot from generate_series(1,v_cd.modifier_slots) s(slot)
  where not exists(select 1 from public.components a where a.parent_component_id=v_c.id and a.modifier_slot=s.slot)
  order by s.slot limit 1;
 end if;
 if v_slot is null or v_slot<1 or v_slot>v_cd.modifier_slots then raise exception 'No such available modifier slot on this component.'; end if;
 if exists(select 1 from public.components a where a.parent_component_id=v_c.id and a.modifier_slot=v_slot) then raise exception 'That modifier slot is already occupied.'; end if;
 update public.components set state='attached',parent_component_id=v_c.id,modifier_slot=v_slot where id=v_m.id;
 return v_m.id;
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
    if v_d.slug='station-coupler' and cardinality(v_parent.coupled_links)>=workshop_private.station_couplers(v_parent.id) then raise exception 'Unlink a shared component before removing this Coupler.'; end if;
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
