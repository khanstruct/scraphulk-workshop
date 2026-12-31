begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('swiftwind-wheels','Swiftwind Wheels','device','movement','wheels',
 'A pair of tall, slender racing wheels with swept brass spokes, clockwork bearings, and lightweight pneumatic tires.',
 'assets/swiftwind-wheels.webp',2,3,4,'{"torque":20,"tire_count":2,"base_speed_ft":40}'::jsonb,
 '[{"key":"ignore_difficult_terrain","name":"Terrain Adaptation","polarity":"positive","description":"Ignores difficult terrain movement penalties."},{"key":"unstable_firing","name":"Unstable Firing","polarity":"negative","description":"Attacks have Disadvantage until stabilized."},{"key":"flat_tire","name":"Flat Tires","polarity":"negative","description":"Moving more than half its movement over difficult terrain requires a DC 16 Wisdom check. Failure results in a Flat Tire."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,2,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('swiftwind-wheels-construction','Construct Swiftwind Wheels','fabricate','Construct the precision racing hubs, swept spokes, and lightweight pneumatic tires.','[]',null,3,2,0,5,15,true),
 ('swiftwind-wheels-warped-spokes','Warped Spokes','repair','Straighten the spokes and repair the hub to restore lost Torque.','[{"op":"add","path":"stats.torque","value":12}]','[{"op":"add","path":"stats.torque","value":-12}]',1,1,0,2,14,false),
 ('swiftwind-wheels-balanced-hubs','Balanced Hubs','upgrade','Stabilize the wheel assembly to remove Unstable Firing.','[{"op":"remove_key","path":"special_features","value":"unstable_firing"}]',null,3,2,0,4,15,false),
 ('swiftwind-wheels-reinforced-sidewalls','Reinforced Sidewalls','upgrade','Lower the Flat Tires check DC from 16 to 14.','[{"op":"remove_key","path":"special_features","value":"flat_tire"},{"op":"append","path":"special_features","value":{"key":"flat_tire","name":"Flat Tires","polarity":"negative","description":"Moving more than half its movement over difficult terrain requires a DC 14 Wisdom check. Failure results in a Flat Tire."}}]',null,2,1,0,3,15,false),
 ('swiftwind-wheels-racing-bearings','Racing Bearings','upgrade','Increase Base Speed by 5 feet.','[{"op":"add","path":"stats.base_speed_ft","value":5}]',null,1,1,0,2,15,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='swiftwind-wheels'
on conflict (slug) do nothing;
-- Ready sample only; regional distribution and resources will be assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='swiftwind-wheels'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='swiftwind-wheels' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
