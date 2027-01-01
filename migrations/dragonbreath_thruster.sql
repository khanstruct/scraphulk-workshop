begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('dragonbreath-thruster','Dragonbreath Thruster','device','movement','combustion',
 'A squat iron thruster with a fearsome dragon-head exhaust and an enclosed rear combustion chamber. Its belching flame propels a grounded scraphulk into a leap or drives an airborne scraphulk horizontally. Blasting powder is replenished between battles; no ammunition tracking is required.',
 'assets/dragonbreath-thruster.webp',3,6,7,
 '{"ground_leap_ft":20,"air_burst_ft":30,"action_name":"Dragonbreath Burst","action_description":"Activate once per round. Provides no sustained Lift and does not increase regular Movement."}'::jsonb,
 '[{"key":"burst_propulsion","name":"Burst Propulsion","polarity":"positive","description":"The thruster provides a separate burst movement action. It can propel a grounded scraphulk in a leap, or provide horizontal thrust while airborne, without increasing regular Movement or Lift."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,2,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('dragonbreath-thruster-construction','Construct Dragonbreath Thruster','fabricate','Cast and assemble the dragon-head exhaust, containment chamber, and mounting hardware.','[]',null,3,2,0,6,15,true),
 ('dragonbreath-thruster-cracked-containment-chamber','Cracked Containment Chamber','repair','Repair the damaged chamber and restore the thruster to operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,1,0,2,15,false),
 ('dragonbreath-thruster-improved-nozzle','Improved Exhaust Nozzle','upgrade','Increase Ground Leap and Aerial Burst by 5 feet each.','[{"op":"add","path":"stats.ground_leap_ft","value":5},{"op":"add","path":"stats.air_burst_ft","value":5}]',null,2,1,0,3,15,false),
 ('dragonbreath-thruster-reinforced-housing','Reinforced Housing','upgrade','Increase HP by 2.','[{"op":"add","path":"hp","value":2}]',null,2,0,0,3,14,false),
 ('dragonbreath-thruster-efficient-drive','Efficient Drive','upgrade','Reduce Energy Cost by 1.','[{"op":"add","path":"base_energy_cost","value":-1}]',null,2,2,0,3,16,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='dragonbreath-thruster'
on conflict (slug) do nothing;
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='dragonbreath-thruster'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='dragonbreath-thruster' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
