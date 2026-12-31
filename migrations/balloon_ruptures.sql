-- Each checked envelope corresponds to its own repair project. Only engineers
-- (including DMs) may mark or manually clear ruptures on installed components.
create or replace function workshop_private.set_balloon_rupture(p_team uuid,p_component uuid,p_balloon integer,p_ruptured boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 v_c public.components%rowtype;
 v_d public.component_definitions%rowtype;
 v_u public.upgrade_definitions%rowtype;
 v_p public.construction_projects%rowtype;
 v_count integer;
begin
 perform workshop_private.require_engineer(p_team);
 if p_balloon is null or p_ruptured is null then raise exception 'Choose a balloon and its condition.'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_team::text,0));
 select c.* into v_c from public.components c where c.id=p_component and c.team_id=p_team and c.state='installed';
 if not found then raise exception 'Select a mounted balloon component.'; end if;
 select * into v_d from public.component_definitions where id=v_c.definition_id;
 if v_d.category<>'movement' or v_d.subcategory<>'balloon' or v_d.kind<>'device' then raise exception 'This is not a balloon component.'; end if;
 v_count:=coalesce((v_d.stats->>'balloon_count')::integer,1);
 if p_balloon not between 1 and v_count then raise exception 'This balloon does not exist.'; end if;
 select * into v_u from public.upgrade_definitions where component_definition_id=v_d.id and action_type='repair' and slug=v_d.slug||'-ruptured-balloon-'||p_balloon;
 if not found then raise exception 'This balloon has no configured rupture repair.'; end if;
 -- Match the regular repair-result lock order (project, then component).
 select * into v_p from public.construction_projects where component_id=p_component and upgrade_definition_id=v_u.id and action_type='repair' order by created_at limit 1 for update;
 select * into v_c from public.components where id=p_component and team_id=p_team and state='installed' for update;
 if not found then raise exception 'Select a mounted balloon component.'; end if;
 if v_p.id is null then
   -- The component lock serializes concurrent first-time damage creation.
   select * into v_p from public.construction_projects where component_id=p_component and upgrade_definition_id=v_u.id and action_type='repair' order by created_at limit 1;
 end if;
 if p_ruptured then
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
 return p_ruptured;
end $$;
create or replace function public.set_balloon_rupture(p_team uuid,p_component uuid,p_balloon integer,p_ruptured boolean)
returns boolean language sql set search_path='' as $$
 select workshop_private.set_balloon_rupture(p_team,p_component,p_balloon,p_ruptured)
$$;
revoke all on function workshop_private.set_balloon_rupture(uuid,uuid,integer,boolean) from public,anon,authenticated;
revoke all on function public.set_balloon_rupture(uuid,uuid,integer,boolean) from public,anon,authenticated;
grant execute on function workshop_private.set_balloon_rupture(uuid,uuid,integer,boolean) to authenticated;
grant execute on function public.set_balloon_rupture(uuid,uuid,integer,boolean) to authenticated;

-- A completely ruptured multi-envelope assembly is inoperable server-side as
-- well as in the Overview. Partial ruptures still allow operation.
create or replace function workshop_private.component_is_operational(p_component uuid)
returns boolean language plpgsql stable set search_path='' as $$
declare v_ok boolean; v_effect jsonb; v_sub text; v_stats jsonb; v_count integer; v_ruptured integer;
begin
 select c.is_functional,d.subcategory,coalesce(d.stats,'{}'::jsonb)||coalesce(c.stats_overrides,'{}'::jsonb)
 into v_ok,v_sub,v_stats from public.components c join public.component_definitions d on d.id=c.definition_id where c.id=p_component;
 if not found then return false; end if;
 for v_effect in select a.effect from workshop_private.active_component_effects(p_component) a
 where (a.effect->>'path'='is_functional' or (v_sub='balloon' and a.effect->>'path' ~ '^stats\.balloon_[0-9]+_ruptured$'))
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
 return coalesce(v_ok,false);
end $$;
revoke all on function workshop_private.component_is_operational(uuid) from public,anon,authenticated;
grant execute on function workshop_private.component_is_operational(uuid) to authenticated;
