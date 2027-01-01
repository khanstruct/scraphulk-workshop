begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('twin-screw-propellers','Twin-Screw Propellers','device','movement','propellers',
 'A matched pair of heavy wooden screws, reinforced with iron, each driven by a mechanical shaft. They provide reliable horizontal propulsion while airborne.',
 'assets/twin-screw-propellers.webp',3,6,5,
 '{"propulsion_speed_ft":20,"action_name":"Twin-Screw Propulsion","action_description":"The operator engages the drive shafts. Requires sufficient Lift; provides no vertical movement."}'::jsonb,
 '[]'::jsonb,'{}'::jsonb,'[]'::jsonb,true,14,2,false,'{}'),
('arcane-vortex-propeller','Arcane Vortex Propeller','device','movement','propellers',
 'A lightweight, rune-engraved bronze propeller, energized by a conduit crystal that amplifies the thrust of its blades. Its delicate arcane assembly is vulnerable to damage.',
 'assets/arcane-vortex-propeller.webp',2,3,6,
 '{"propulsion_speed_ft":30,"action_name":"Arcane Vortex Propulsion","action_description":"The operator channels Energy into the arcane drive. Requires sufficient Lift; provides no vertical movement."}'::jsonb,
 '[{"key":"fragile","description":"The delicate runic blades and conduit assembly are particularly vulnerable to damage."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,16,2,true,'{}')
on conflict (slug) do nothing;
with recipes(device,slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('twin-screw-propellers','twin-screw-propellers-construction','Construct Twin-Screw Propellers','fabricate','Carve and balance two propellers, reinforce their blades, and build the drive shafts.','[]',null,3,2,0,6,15,true),
 ('twin-screw-propellers','twin-screw-propellers-sheared-drive-shaft','Sheared Drive Shaft','repair','Replace the sheared shaft and restore propulsion.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,1,0,2,14,false),
 ('twin-screw-propellers','twin-screw-propellers-balanced-blades','Balanced Blades','upgrade','Increase Propulsion Speed by 5 feet.','[{"op":"add","path":"stats.propulsion_speed_ft","value":5}]',null,2,1,0,3,15,false),
 ('twin-screw-propellers','twin-screw-propellers-lightened-shafts','Lightened Shafts','upgrade','Reduce Weight by 1.','[{"op":"add","path":"weight","value":-1}]',null,2,1,0,3,14,false),
 ('twin-screw-propellers','twin-screw-propellers-reinforced-hubs','Reinforced Hubs','upgrade','Increase HP by 2.','[{"op":"add","path":"hp","value":2}]',null,2,0,0,3,13,false),
 ('arcane-vortex-propeller','arcane-vortex-propeller-construction','Construct Arcane Vortex Propeller','fabricate','Forge lightweight bronze blades, inscribe their runes, and align the conduit crystal and drive shaft.','[]',null,2,1,1,6,17,true),
 ('arcane-vortex-propeller','arcane-vortex-propeller-shattered-conduit','Shattered Conduit Crystal','repair','Replace the conduit crystal and restore the arcane drive.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,0,1,2,16,false),
 ('arcane-vortex-propeller','arcane-vortex-propeller-amplified-runes','Amplified Runes','upgrade','Increase Propulsion Speed by 5 feet.','[{"op":"add","path":"stats.propulsion_speed_ft","value":5}]',null,1,0,1,3,17,false),
 ('arcane-vortex-propeller','arcane-vortex-propeller-efficient-conduit','Efficient Conduit','upgrade','Reduce Energy Cost by 1.','[{"op":"add","path":"base_energy_cost","value":-1}]',null,1,1,1,3,16,false),
 ('arcane-vortex-propeller','arcane-vortex-propeller-protective-casing','Protective Casing','upgrade','Remove Fragile, add 2 HP and 1 Weight.','[{"op":"remove_key","path":"special_features","value":"fragile"},{"op":"add","path":"hp","value":2},{"op":"add","path":"weight","value":1}]',null,2,0,0,3,15,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r join public.component_definitions d on d.slug=r.device
on conflict (slug) do nothing;
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('twin-screw-propellers','arcane-vortex-propeller')
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug in ('twin-screw-propellers','arcane-vortex-propeller') and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
-- The manual propeller uses the operator's movement, not their Action.
update public.component_definitions
set stats=jsonb_set(stats,'{action_description}',to_jsonb('The operator spends their own Movement action pedaling the belt drive, leaving their regular Action available. Requires no Energy and provides no lift or vertical movement.'::text)),
special_features='[{"key":"pedal_powered","name":"Pedal-Powered","polarity":"positive","description":"The operator spends their own Movement action to pedal this propeller, moving an airborne scraphulk horizontally once per round without spending Energy or their regular Action."}]'::jsonb
where slug='belt-driven-propeller';
commit;
