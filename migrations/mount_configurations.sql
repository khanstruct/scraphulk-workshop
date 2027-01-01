begin;
-- Use the existing per-instance JSON stat overrides. Installation and the choice
-- are atomic, and only members can choose one of the approved configurations.
create or replace function workshop_private.install_configured_component(p_team uuid,p_component uuid,p_configuration text)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare v_component public.components%rowtype; v_definition public.component_definitions%rowtype;
begin
  perform workshop_private.require_member(p_team);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_team::text,0));
  select * into v_component from public.components where id=p_component and team_id=p_team for update;
  if not found or v_component.state<>'workshop' then raise exception 'Choose a component in your Workshop.'; end if;
  select * into v_definition from public.component_definitions where id=v_component.definition_id;
  if v_definition.kind<>'device' or v_definition.category<>'movement' then raise exception 'This component has no mounting configuration.'; end if;
  if p_configuration is null or not ((v_definition.subcategory='propellers' and p_configuration in ('rear','top')) or (v_definition.subcategory='combustion' and p_configuration in ('rear','bottom'))) then raise exception 'Choose a valid mounting configuration.'; end if;
  perform workshop_private.move_component(p_team,p_component,'installed');
  update public.components set stats_overrides=coalesce(stats_overrides,'{}'::jsonb)||pg_catalog.jsonb_build_object('mount_configuration',p_configuration)
  where id=v_component.id and team_id=p_team;
  return v_component.id;
end $function$;
revoke all on function workshop_private.install_configured_component(uuid,uuid,text) from public, anon;
grant execute on function workshop_private.install_configured_component(uuid,uuid,text) to authenticated;
create or replace function public.install_configured_component(p_team uuid,p_component uuid,p_configuration text)
returns uuid language sql security invoker set search_path to ''
as $function$ select workshop_private.install_configured_component(p_team,p_component,p_configuration) $function$;
revoke all on function public.install_configured_component(uuid,uuid,text) from public, anon;
grant execute on function public.install_configured_component(uuid,uuid,text) to authenticated;
-- The configuration-specific mechanics are rendered from effective stats.
update public.component_definitions
set stats=jsonb_set(stats,'{action_description}',to_jsonb('The operator spends their own Movement action pedaling the belt drive, leaving their regular Action available. Requires no Energy.'::text)),
    description='A carved wooden propeller on an iron shaft, driven by a leather belt and pedal mechanism. May be rear-mounted for horizontal propulsion or top-mounted for powered Lift.',
    special_features='[{"key":"pedal_powered","name":"Pedal-Powered","polarity":"positive","description":"The operator spends their own Movement action to activate this propeller once per round without spending Energy or their regular Action."}]'::jsonb
where slug='belt-driven-propeller';
update public.component_definitions set
stats=jsonb_set(stats,'{action_description}',to_jsonb('The operator engages the drive shafts.'::text)),
description='A matched pair of heavy iron-reinforced wooden screws. Rear-mounted for horizontal propulsion or top-mounted for powered Lift.'
where slug='twin-screw-propellers';
update public.component_definitions set
stats=jsonb_set(stats,'{action_description}',to_jsonb('The operator channels Energy into the arcane drive.'::text)),
description='A lightweight, rune-engraved bronze propeller, energized by a conduit crystal. Rear-mounted for horizontal propulsion or top-mounted for powered Lift. Its delicate arcane assembly is vulnerable to damage.'
where slug='arcane-vortex-propeller';
update public.component_definitions set
description='A squat iron thruster with a fearsome dragon-head exhaust and an enclosed rear combustion chamber. Rear-mounted for horizontal thrust or bottom-mounted for a powered leap. Blasting powder is replenished between battles; no ammunition tracking is required.',
special_features='[{"key":"burst_propulsion","name":"Burst Propulsion","polarity":"positive","description":"The thruster provides a separate burst movement action based on its mounting configuration, without increasing regular Movement or Lift."}]'::jsonb
where slug='dragonbreath-thruster';
-- Make free hover explicitly dependent on passive balloon lift, not potential rotor lift.
update public.component_definitions d
set special_features=(
 select jsonb_agg(case when e->>'key'='buoyant_lift' then jsonb_set(e,'{description}',to_jsonb('Hover without spending Energy while passive balloon Lift equals or exceeds Total Weight. A Vertical Movement action costs 1 Energy per functional balloon component, unaffected by engine efficiency; ascend or descend up to Vertical Movement once per round. Powered rotor Lift requires separate activation each round.'::text)) else e end order by ord)
 from jsonb_array_elements(d.special_features) with ordinality f(e,ord)
)
where category='movement' and subcategory='balloon' and special_features @> '[{"key":"buoyant_lift"}]'::jsonb;
commit;
