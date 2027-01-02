begin;
-- The drill is powered independently even though it is a melee weapon.
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('industrial-boring-drill','Industrial Boring Drill','device','melee','piercing',
 'A massive forged helical bit driven by a rugged, gear-driven iron housing and reinforced mounting flange. Designed to bore through compacted refuse and penetrate enemy scraphulks.',
 'assets/industrial-boring-drill.webp',3,8,5,
 '{"reach_ft":5,"damage_type":"piercing","attack_bonus":2,"damage_bonus":0,"ability_attack":true,"damage_die_sides":8,"damage_dice_count":3,"powered_melee":true}'::jsonb,
 '[{"key":"continuous_boring","name":"Continuous Boring","polarity":"positive","description":"After hitting a target with the drill, the operator can use their action on subsequent turns to automatically deal the drill’s damage to that target, without making another attack roll, provided neither scraphulk has moved. Doing so requires only the drill’s Energy Cost after engine efficiency."},{"key":"excavator","name":"Excavator","polarity":"positive","description":"While mounted directly to the chassis, the scraphulk gains a Burrowing Speed equal to half its Movement Speed, rounded down. It can burrow through earth, sand, and loose scrap, but not solid stone or intact metal structures. Burrowing uses the Movement action and costs the combined Movement and Drill Energy Cost, with engine efficiency applied once."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,2,false,'{}')
on conflict (slug) do nothing;

with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('industrial-boring-drill-construction','Construct Industrial Boring Drill','fabricate','Forge the helical drill bit, assemble the drive shaft and gearbox, and fit the reinforced mounting flange.','[]',null,4,2,0,7,16,true),
 ('industrial-boring-drill-jammed-drive','Seized Drill Drive','repair','Clear the seized gearbox and restore operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,1,0,2,15,false),
 ('industrial-boring-drill-blunted-bit','Blunted Drill Bit','repair','Reforge the damaged bit to restore drilling damage and accuracy.','[{"op":"add","path":"stats.attack_bonus","value":1},{"op":"add","path":"stats.damage_dice_count","value":1}]','[{"op":"add","path":"stats.attack_bonus","value":-1},{"op":"add","path":"stats.damage_dice_count","value":-1}]',2,0,0,1,14,false),
 ('industrial-boring-drill-reinforced-housing','Reinforced Housing','upgrade','Increase the drill’s HP contribution by 3.','[{"op":"add","path":"hp","value":3}]',null,2,0,0,3,14,false),
 ('industrial-boring-drill-balanced-mount','Balanced Mounting','upgrade','Increase Accuracy Bonus by 1.','[{"op":"add","path":"stats.attack_bonus","value":1}]',null,1,1,0,3,15,false),
 ('industrial-boring-drill-refined-drive','Refined Drive','upgrade','Reduce the drill’s base Energy Cost by 1.','[{"op":"add","path":"base_energy_cost","value":-1}]',null,1,1,0,3,15,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='industrial-boring-drill'
on conflict (slug) do nothing;

insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='industrial-boring-drill'
and not exists(select 1 from public.components c where c.definition_id=d.id);

insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='industrial-boring-drill' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
