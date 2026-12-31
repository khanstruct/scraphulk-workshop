begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('surge-regulator','Surge Regulator','device','power','regulator',
 'A reinforced pressure chamber fitted with spring valves, pistons, and a conduit crystal that channels the engine’s power surge during Overdrive.',
 'assets/surge-regulator.webp',2,5,null,'{}'::jsonb,
 '[{"key":"surge_regulator","name":"Surge Regulator","polarity":"positive","description":"Whenever the crew chooses to enter Overdrive, generate 3 additional Energy before rerolling all dice. This bonus is at risk of being lost on a stall and can be protected by a Capacitor as normal. Only one Surge Regulator’s bonus applies per Overdrive, regardless of how many are mounted."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,0,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('surge-regulator-construction','Construct Surge Regulator','fabricate','Construct the pressure vessel, valve mechanism, and conduit assembly.','[]',null,3,1,1,5,15,true),
 ('surge-regulator-ruptured-pressure-valve','Ruptured Pressure Valve','repair','Replace the broken valve and restore pressure control.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,1,0,2,14,false),
 ('surge-regulator-high-flow-chamber','High-Flow Chamber','upgrade','Increase the Overdrive bonus from 3 to 5 Energy.','[{"op":"remove_key","path":"special_features","value":"surge_regulator"},{"op":"append","path":"special_features","value":{"key":"surge_regulator","name":"Surge Regulator","polarity":"positive","description":"Whenever the crew chooses to enter Overdrive, generate 5 additional Energy before rerolling all dice. This bonus is at risk of being lost on a stall and can be protected by a Capacitor as normal. Only one Surge Regulator’s bonus applies per Overdrive, regardless of how many are mounted."}}]',null,2,1,1,3,16,false),
 ('surge-regulator-reinforced-pressure-vessel','Reinforced Pressure Vessel','upgrade','Reinforce the pressure vessel and mounting frame.','[{"op":"add","path":"hp","value":4}]',null,2,0,0,3,14,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='surge-regulator'
on conflict (slug) do nothing;
-- Ready sample only; regional distribution and resources will be assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='surge-regulator'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='surge-regulator' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
