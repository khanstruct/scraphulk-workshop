begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('boilerjet-thruster','Boilerjet Thruster','device','movement','combustion',
 'A compact, fire-heated boiler that expels a concentrated burst of steam through a flared bronze nozzle. Its modest thrust is economical to operate. Rear-mount it for horizontal thrust or bottom-mount it for a powered leap.',
 'assets/boilerjet-thruster.webp',2,5,4,
 '{"ground_leap_ft":10,"air_burst_ft":15,"action_name":"Boilerjet Burst","action_description":"Activate once per round. Provides no sustained Lift and does not increase regular Movement."}'::jsonb,
 '[{"key":"burst_propulsion","name":"Burst Propulsion","polarity":"positive","description":"The thruster provides a separate burst movement action based on its mounting configuration, without increasing regular Movement or Lift."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,13,1,false,'{}'),
('phoenixfire-thruster','Phoenixfire Thruster','device','movement','combustion',
 'An enchanted bronze exhaust chamber whose conduit crystal releases a brief torrent of magical flame. Its tremendous thrust comes at the expense of durability and Energy. Rear-mount it for horizontal thrust or bottom-mount it for a powered leap.',
 'assets/phoenixfire-thruster.webp',2,4,9,
 '{"ground_leap_ft":30,"air_burst_ft":45,"action_name":"Phoenixfire Burst","action_description":"Activate once per round. Provides no sustained Lift and does not increase regular Movement."}'::jsonb,
 '[{"key":"burst_propulsion","name":"Burst Propulsion","polarity":"positive","description":"The thruster provides a separate burst movement action based on its mounting configuration, without increasing regular Movement or Lift."},{"key":"fragile","name":"Fragile","polarity":"negative","description":"The delicate conduit assembly is vulnerable to damage. +1 Vulnerability."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,17,2,true,'{}')
on conflict (slug) do nothing;
with recipes(device,slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('boilerjet-thruster','boilerjet-thruster-construction','Construct Boilerjet Thruster','fabricate','Assemble the boiler, exhaust nozzle, valves and mounting assembly.','[]',null,2,1,0,6,13,true),
 ('boilerjet-thruster','boilerjet-thruster-ruptured-boiler','Ruptured Boiler','repair','Replace the damaged boiler casing and restore propulsion.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,1,0,1,13,false),
 ('boilerjet-thruster','boilerjet-thruster-focused-exhaust','Focused Exhaust','upgrade','Increase Ground Leap and Aerial Burst by 5 feet each.','[{"op":"add","path":"stats.ground_leap_ft","value":5},{"op":"add","path":"stats.air_burst_ft","value":5}]',null,2,1,0,3,14,false),
 ('boilerjet-thruster','boilerjet-thruster-lightened-boiler','Lightened Boiler','upgrade','Reduce Weight by 1.','[{"op":"add","path":"weight","value":-1}]',null,2,1,0,3,15,false),
 ('boilerjet-thruster','boilerjet-thruster-reinforced-casing','Reinforced Casing','upgrade','Increase HP by 2.','[{"op":"add","path":"hp","value":2}]',null,2,0,0,2,13,false),
 ('phoenixfire-thruster','phoenixfire-thruster-construction','Construct Phoenixfire Thruster','fabricate','Assemble the enchanted exhaust chamber and align its conduit crystal.','[]',null,3,1,1,7,17,true),
 ('phoenixfire-thruster','phoenixfire-thruster-shattered-conduit','Shattered Flame Conduit','repair','Replace and realign the shattered conduit crystal to restore propulsion.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,0,1,2,17,false),
 ('phoenixfire-thruster','phoenixfire-thruster-amplified-runes','Amplified Runes','upgrade','Increase Ground Leap and Aerial Burst by 5 feet each.','[{"op":"add","path":"stats.ground_leap_ft","value":5},{"op":"add","path":"stats.air_burst_ft","value":5}]',null,2,0,1,3,18,false),
 ('phoenixfire-thruster','phoenixfire-thruster-efficient-conduit','Efficient Conduit','upgrade','Reduce Energy Cost by 1.','[{"op":"add","path":"base_energy_cost","value":-1}]',null,1,1,1,3,17,false),
 ('phoenixfire-thruster','phoenixfire-thruster-protective-cage','Protective Cage','upgrade','Remove Fragile, increase HP by 2 and Weight by 1.','[{"op":"remove_key","path":"special_features","value":"fragile"},{"op":"add","path":"hp","value":2},{"op":"add","path":"weight","value":1}]',null,3,0,0,3,16,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r join public.component_definitions d on d.slug=r.device
on conflict (slug) do nothing;
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('boilerjet-thruster','phoenixfire-thruster')
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug in ('boilerjet-thruster','phoenixfire-thruster') and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
