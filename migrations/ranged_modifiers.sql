begin;
-- Tag the actual attack-roll and mechanical projectile devices.
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'ranged_attack_roll')
where kind='device' and category='ranged' and stats ? 'attack_bonus' and not (stats ? 'save_dc')
and not ('ranged_attack_roll'=any(coalesce(tags,'{}')));
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'mechanical_feeder')
where kind='device' and category='ranged' and subcategory in ('auto','repeater')
and (tags && array['barreled','tension_driven']) and coalesce((stats->>'attacks_per_activation')::integer,0)>0
and not ('mechanical_feeder'=any(coalesce(tags,'{}')));
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'recoil_compatible')
where kind='device' and category='ranged' and subcategory in ('cannon','launcher','auto','repeater')
and (tags && array['barreled','tension_driven']) and stats ? 'attack_bonus' and not (stats ? 'save_dc')
and not ('recoil_compatible'=any(coalesce(tags,'{}')));
-- The original Extended Barrel keeps its ID, salvage tokens, and art.
-- Explicit long ranges rise by 60 ft.; implicit long ranges are derived
-- by the existing double-normal-range rule.
update public.component_definitions
set modifier_effects='[{"op":"add","path":"stats.range_ft","value":30,"if_positive":true},{"op":"add","path":"stats.long_range_ft","value":60,"if_positive":true}]'::jsonb, description='A long iron barrel extension fitted to a barreled cannon to increase its effective range.'
where slug='prototype-barrel' and kind='modifier' and category='ranged';

with designs(slug,name,subcategory,description,weight,salvage_dc,compatibility,modifier_effects) as (values
('telescopic-sight','Telescopic Sight','cannon','A brass optical sight with a small focusing telescope and adjustable mounting cradle.',0,13,'{"tags":["ranged_attack_roll"],"categories":["ranged"]}'::jsonb,'[{"op":"add","path":"stats.attack_bonus","value":1}]'::jsonb),
('reinforced-tension-spring','Reinforced Tension Spring','cannon','A reinforced spring assembly for tension-driven bolt and harpoon launchers, increasing the force of each shot.',1,13,'{"subcategories":["cannon","launcher","auto","repeater"],"tags":["tension_driven"]}'::jsonb,'[{"op":"add","path":"stats.damage_bonus","value":2}]'::jsonb),
('ratcheting-feeder','Ratcheting Feeder','auto','A gnomish ratchet assembly that accelerates the loading cycle of a mechanical rapid-fire weapon, at the expense of Energy.',1,14,'{"subcategories":["auto","repeater"],"tags":["mechanical_feeder"]}'::jsonb,'[{"op":"add","path":"stats.attacks_per_activation","value":1},{"op":"add","path":"base_energy_cost","value":1}]'::jsonb),
('recoil-dampener','Recoil Dampener','cannon','A spring-cushioned mounting carriage that steadies the aim of a projectile weapon as it fires.',1,13,'{"subcategories":["cannon","launcher","auto","repeater"],"tags":["recoil_compatible"]}'::jsonb,'[{"op":"add","path":"stats.attack_bonus","value":1}]'::jsonb),
('focused-nozzle','Focused Nozzle','projector','A tapered nozzle that concentrates the projector’s discharge, making its effect more difficult to avoid.',1,13,'{"subcategories":["projector"],"tags":["sprayer"]}'::jsonb,'[{"op":"add","path":"stats.save_dc","value":1}]'::jsonb),
('flared-nozzle','Flared Nozzle','projector','A broad flared spout that increases the area reached by a projector’s discharge.',1,13,'{"subcategories":["projector"],"tags":["sprayer"]}'::jsonb,'[{"op":"add","path":"stats.area_size_ft","value":5}]'::jsonb)
)
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
select slug,name,'modifier','ranged',subcategory,description,'assets/'||slug||'.webp',weight,0,null,'{}'::jsonb,'[]'::jsonb,compatibility,modifier_effects,true,salvage_dc,0,false,'{}'
from designs on conflict(slug) do nothing;

with recipes(component_slug,description,scrap,oil,crystals,progress,dc) as (values
('prototype-barrel','Forge and fit the barrel extension and reinforced mounting collar.',2,0,0,3,14),
('telescopic-sight','Grind the lenses and assemble the brass focusing tube and mounting cradle.',1,0,0,3,14),
('reinforced-tension-spring','Temper the heavy coil and fit its reinforced end mounts.',2,0,0,3,14),
('ratcheting-feeder','Forge and align the ratchet gears and fit the lubricated feeder brackets.',2,1,0,4,15),
('recoil-dampener','Forge the sliding carriage and fit its compression spring and oiled guides.',2,1,0,3,14),
('focused-nozzle','Form the tapered nozzle and seal the mounting collar.',1,0,0,3,13),
('flared-nozzle','Form the flared nozzle and fit its reinforced mounting collar.',2,0,0,3,13)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.component_slug||'-construction','Construct '||d.name,'fabricate',d.id,'{}'::jsonb,r.description,'[]'::jsonb,null,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,true,false
from recipes r join public.component_definitions d on d.slug=r.component_slug
where not exists(select 1 from public.upgrade_definitions u where u.component_definition_id=d.id and u.action_type='fabricate')
on conflict(slug) do nothing;
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('prototype-barrel','telescopic-sight','reinforced-tension-spring','ratcheting-feeder','recoil-dampener','focused-nozzle','flared-nozzle')
and not exists(select 1 from public.components c where c.definition_id=d.id);
commit;
