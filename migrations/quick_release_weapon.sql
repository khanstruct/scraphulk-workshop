-- Quick Release is an equipped-arm action, not an inventory transfer.
create or replace function workshop_private.quick_release_weapon(p_team uuid,p_arm uuid,p_incoming uuid,p_expected_weapon uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 v_arm public.components%rowtype;
 v_weapon public.components%rowtype;
 v_current uuid;
 v_shield boolean;
begin
 perform workshop_private.require_member(p_team);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_team::text,0));
 select c.* into v_arm from public.components c join public.component_definitions d on d.id=c.definition_id
 where c.id=p_arm and c.team_id=p_team and c.state='installed' and d.kind='device' and d.category='utility' and d.subcategory='manipulation' for update of c;
 if not found or not workshop_private.component_is_operational(p_arm) then raise exception 'Choose an operational mounted arm.'; end if;
 if not exists(select 1 from public.components m join public.component_definitions md on md.id=m.definition_id
 where m.team_id=p_team and m.parent_component_id=p_arm and m.state='attached' and m.is_functional and md.kind='modifier' and md.slug='quick-release-mount') then
 raise exception 'This arm needs a Quick-Release Mount.'; end if;
 select c.id,(d.category='defense') into v_current,v_shield from public.components c join public.component_definitions d on d.id=c.definition_id
 where c.team_id=p_team and c.state='installed' and d.kind='device' and (d.category in ('melee','ranged') or (d.category='defense' and d.subcategory='shield'))
 and c.stats_overrides->>'arm_component_id'=p_arm::text for update of c;
 if v_current is distinct from p_expected_weapon then raise exception 'The mounted weapon has changed; choose again.'; end if;
 if coalesce(v_shield,false) then raise exception 'Cannot exchange a shield using Quick Release.'; end if;
 select c.* into v_weapon from public.components c join public.component_definitions d on d.id=c.definition_id
 where c.id=p_incoming and c.team_id=p_team and c.state='installed' and d.kind='device' and d.category in ('melee','ranged')
 and c.stats_overrides->>'arm_component_id' is null for update of c;
 if not found or not workshop_private.component_is_operational(p_incoming) then raise exception 'Choose a working chassis-mounted weapon.'; end if;
 if v_current is not null then
 update public.components set stats_overrides=coalesce(stats_overrides,'{}'::jsonb)||pg_catalog.jsonb_build_object('arm_component_id',null::uuid)
 where id=v_current and team_id=p_team;
 end if;
 update public.components set stats_overrides=coalesce(stats_overrides,'{}'::jsonb)||pg_catalog.jsonb_build_object('arm_component_id',p_arm)
 where id=p_incoming and team_id=p_team;
 return p_incoming;
end $$;
revoke all on function workshop_private.quick_release_weapon(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function workshop_private.quick_release_weapon(uuid,uuid,uuid,uuid) to authenticated;
create or replace function public.quick_release_weapon(p_team uuid,p_arm uuid,p_incoming uuid,p_expected_weapon uuid)
returns uuid language sql security invoker set search_path='' as $$
select workshop_private.quick_release_weapon(p_team,p_arm,p_incoming,p_expected_weapon)
$$;
revoke all on function public.quick_release_weapon(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.quick_release_weapon(uuid,uuid,uuid,uuid) to authenticated;

-- An empty hinged mount can also be controlled solely for its Quick Release action.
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
  if not exists(select 1 from public.components c join public.component_definitions d on d.id=c.definition_id where c.id::text=p_target and c.team_id=p_team and c.state='installed' and workshop_private.component_is_operational(c.id) and d.kind='device' and d.category<>'movement' and d.subcategory<>'operator_station' and (d.category in ('melee','ranged') or (d.category='utility' and d.subcategory='manipulation' and exists(select 1 from public.components m join public.component_definitions md on md.id=m.definition_id where m.team_id=p_team and m.parent_component_id=c.id and m.state='attached' and m.is_functional and md.slug='quick-release-mount')) or nullif(coalesce(c.stats_overrides->>'action_description',d.stats->>'action_description'),'') is not null or exists(select 1 from public.construction_projects p cross join lateral jsonb_array_elements(p.effects) e where p.component_id=c.id and p.status='completed' and e->>'path'='stats.action_description'))) then raise exception 'Choose an available mounted action component.'; end if;
 end if;
 v_shared:=exists(select 1 from public.components c where c.team_id=p_team and c.state='installed' and c.id<>p_station and p_target=any(c.station_links));
 if v_shared and cardinality(v_c.coupled_links)>=workshop_private.station_couplers(p_station) then raise exception 'Attach an available Coupler to share this action.'; end if;
 update public.components set station_links=array_append(station_links,p_target),coupled_links=case when v_shared then array_append(coupled_links,p_target) else coupled_links end where id=p_station;
 return p_station;
end $function$;

