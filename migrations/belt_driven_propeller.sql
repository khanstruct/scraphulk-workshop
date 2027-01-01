begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('belt-driven-propeller','Belt-Driven Propeller','device','movement','propellers',
 'A carved wooden propeller on an iron shaft, driven by a leather belt and pedal mechanism. Designed to propel an airborne scraphulk horizontally without drawing power from its engine.',
 'assets/belt-driven-propeller.webp',1,3,0,
 '{"propulsion_speed_ft":10,"action_name":"Pedal Propeller","action_description":"The operator spends their action pedaling the belt drive. Requires no Energy and provides no lift or vertical movement.","action_energy_cost":0}'::jsonb,
 '[{"key":"pedal_powered","name":"Pedal-Powered","polarity":"positive","description":"The operator can pedal this propeller to move an airborne scraphulk horizontally once per round without spending Energy."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,12,1,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('belt-driven-propeller-construction','Construct Belt-Driven Propeller','fabricate','Carve and balance the wooden blades, forge the shaft, and assemble a pedal-driven leather belt transmission.','[]',null,2,1,0,6,12,true),
 ('belt-driven-propeller-snapped-drive-belt','Snapped Drive Belt','repair','Replace the snapped leather belt. Restores propulsion.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,0,0,1,11,false),
 ('belt-driven-propeller-improved-pitch','Improved Blade Pitch','upgrade','Increase Propulsion Speed by 5 feet.','[{"op":"add","path":"stats.propulsion_speed_ft","value":5}]',null,2,0,0,3,13,false),
 ('belt-driven-propeller-reinforced-hub','Reinforced Hub','upgrade','Increase HP by 2.','[{"op":"add","path":"hp","value":2}]',null,2,0,0,3,12,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='belt-driven-propeller'
on conflict (slug) do nothing;
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='belt-driven-propeller'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='belt-driven-propeller' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
