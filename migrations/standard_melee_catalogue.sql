begin;
-- Standard vehicle-scale melee weapons. Power comes from the arm or movement.
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('iron-longsword','Iron Longsword','device','melee','slashing',
 'A massive, double-edged forged iron blade with a reinforced mounting tang. A dependable, balanced weapon built to be mounted on a scraphulk.',
 'assets/iron-longsword.webp',2,5,null,'{"reach_ft":5,"damage_type":"slashing","attack_bonus":5,"damage_bonus":0,"damage_die_sides":8,"damage_dice_count":2}'::jsonb,'[]'::jsonb,'{}'::jsonb,'[]'::jsonb,true,13,1,false,'{}'),
('great-axe','Great Axe','device','melee','slashing',
 'A broad, heavy axe head fixed to a stout, reinforced haft and iron mounting socket. Delivers tremendous chopping blows but sacrifices precision.',
 'assets/great-axe.webp',3,6,null,'{"reach_ft":5,"damage_type":"slashing","attack_bonus":3,"damage_bonus":0,"damage_die_sides":12,"damage_dice_count":2}'::jsonb,'[]'::jsonb,'{}'::jsonb,'[]'::jsonb,true,14,2,false,'{}'),
('warhammer','Warhammer','device','melee','bludgeoning',
 'A massive solid striking head on a reinforced shaft. Designed to batter heavy machinery, with thick iron construction capable of withstanding punishment.',
 'assets/warhammer.webp',3,7,null,'{"reach_ft":5,"damage_type":"bludgeoning","attack_bonus":4,"damage_bonus":0,"damage_die_sides":10,"damage_dice_count":2}'::jsonb,'[]'::jsonb,'{}'::jsonb,'[]'::jsonb,true,14,2,false,'{}'),
('spiked-mace','Spiked Mace','device','melee','bludgeoning',
 'A compact, spiked iron striking head fitted to a short machine-mountable shaft. A light, sturdy and inexpensive alternative to heavier bludgeoning weapons.',
 'assets/spiked-mace.webp',1,4,null,'{"reach_ft":5,"damage_type":"bludgeoning","attack_bonus":4,"damage_bonus":0,"damage_die_sides":6,"damage_dice_count":2}'::jsonb,'[]'::jsonb,'{}'::jsonb,'[]'::jsonb,true,12,1,false,'{}'),
('forged-rapier','Forged Rapier','device','melee','piercing',
 'A long, narrow, precisely forged thrusting blade with a reinforced mounting collar. Exceptionally accurate and light, though its slender construction is less durable.',
 'assets/forged-rapier.webp',1,3,null,'{"reach_ft":5,"damage_type":"piercing","attack_bonus":6,"damage_bonus":0,"damage_die_sides":6,"damage_dice_count":2}'::jsonb,'[]'::jsonb,'{}'::jsonb,'[]'::jsonb,true,14,1,false,'{}')
on conflict (slug) do nothing;

with recipes(device,slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('iron-longsword','iron-longsword-construction','Construct Iron Longsword','fabricate','Forge the blade and mount its reinforced tang.','[]',null,2,0,0,5,13,true),
 ('iron-longsword','iron-longsword-fractured-blade','Fractured Blade','repair','Replace the fractured blade and restore the weapon to operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,0,0,2,13,false),
 ('iron-longsword','iron-longsword-chipped-edge','Chipped Edge','repair','Restore the damaged cutting edge.','[{"op":"add","path":"stats.attack_bonus","value":2},{"op":"add","path":"stats.damage_dice_count","value":1}]','[{"op":"add","path":"stats.attack_bonus","value":-2},{"op":"add","path":"stats.damage_dice_count","value":-1}]',1,0,0,1,12,false),
 ('iron-longsword','iron-longsword-honed-edge','Honed Edge','upgrade','Increase damage by 2.','[{"op":"add","path":"stats.damage_bonus","value":2}]',null,1,0,0,2,13,false),
 ('iron-longsword','iron-longsword-balanced-mount','Balanced Mount','upgrade','Increase attack bonus by 1.','[{"op":"add","path":"stats.attack_bonus","value":1}]',null,1,1,0,3,14,false),
 ('iron-longsword','iron-longsword-reinforced-tang','Reinforced Tang','upgrade','Increase HP by 2.','[{"op":"add","path":"hp","value":2}]',null,2,0,0,2,13,false),
 ('great-axe','great-axe-construction','Construct Great Axe','fabricate','Forge the axe head and assemble its reinforced haft and socket.','[]',null,3,0,0,6,14,true),
 ('great-axe','great-axe-fractured-haft','Fractured Haft','repair','Replace the broken haft and restore the weapon to operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,0,0,2,14,false),
 ('great-axe','great-axe-bent-edge','Bent Axe Edge','repair','Straighten and reforge the damaged axe edge.','[{"op":"add","path":"stats.attack_bonus","value":2},{"op":"add","path":"stats.damage_dice_count","value":1}]','[{"op":"add","path":"stats.attack_bonus","value":-2},{"op":"add","path":"stats.damage_dice_count","value":-1}]',2,0,0,1,13,false),
 ('great-axe','great-axe-tempered-edge','Tempered Edge','upgrade','Increase damage by 3.','[{"op":"add","path":"stats.damage_bonus","value":3}]',null,2,0,0,3,15,false),
 ('great-axe','great-axe-counterbalanced-head','Counterbalanced Head','upgrade','Increase attack bonus by 1.','[{"op":"add","path":"stats.attack_bonus","value":1}]',null,2,1,0,3,15,false),
 ('great-axe','great-axe-lightened-haft','Lightened Haft','upgrade','Reduce Weight by 1.','[{"op":"add","path":"weight","value":-1}]',null,2,0,0,3,14,false),
 ('warhammer','warhammer-construction','Construct Warhammer','fabricate','Forge the striking head and assemble its heavy mounting shaft.','[]',null,3,0,0,6,14,true),
 ('warhammer','warhammer-split-shaft','Split Hammer Shaft','repair','Replace the broken shaft and restore the weapon to operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,0,0,2,14,false),
 ('warhammer','warhammer-loose-head','Loose Hammer Head','repair','Secure the loosened striking head and restore the weapon.','[{"op":"add","path":"stats.attack_bonus","value":2},{"op":"add","path":"stats.damage_dice_count","value":1}]','[{"op":"add","path":"stats.attack_bonus","value":-2},{"op":"add","path":"stats.damage_dice_count","value":-1}]',1,0,0,2,13,false),
 ('warhammer','warhammer-reinforced-head','Reinforced Head','upgrade','Increase HP by 3.','[{"op":"add","path":"hp","value":3}]',null,2,0,0,3,14,false),
 ('warhammer','warhammer-heavy-face','Heavy Striking Face','upgrade','Increase damage by 3 and Weight by 1.','[{"op":"add","path":"stats.damage_bonus","value":3},{"op":"add","path":"weight","value":1}]',null,2,0,0,3,14,false),
 ('warhammer','warhammer-balanced-haft','Balanced Haft','upgrade','Increase attack bonus by 1.','[{"op":"add","path":"stats.attack_bonus","value":1}]',null,2,1,0,3,15,false),
 ('spiked-mace','spiked-mace-construction','Construct Spiked Mace','fabricate','Forge the spiked striking head and mount it on a short shaft.','[]',null,2,0,0,4,12,true),
 ('spiked-mace','spiked-mace-broken-shaft','Broken Mace Shaft','repair','Replace the broken shaft and restore the weapon to operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,0,0,2,12,false),
 ('spiked-mace','spiked-mace-cracked-head','Cracked Mace Head','repair','Repair the cracked striking head.','[{"op":"add","path":"stats.attack_bonus","value":2},{"op":"add","path":"stats.damage_dice_count","value":1}]','[{"op":"add","path":"stats.attack_bonus","value":-2},{"op":"add","path":"stats.damage_dice_count","value":-1}]',1,0,0,1,12,false),
 ('spiked-mace','spiked-mace-hardened-spikes','Hardened Spikes','upgrade','Increase damage by 2.','[{"op":"add","path":"stats.damage_bonus","value":2}]',null,1,0,0,2,12,false),
 ('spiked-mace','spiked-mace-reinforced-socket','Reinforced Socket','upgrade','Increase HP by 2.','[{"op":"add","path":"hp","value":2}]',null,1,0,0,2,12,false),
 ('spiked-mace','spiked-mace-balanced-mount','Balanced Mount','upgrade','Increase attack bonus by 1.','[{"op":"add","path":"stats.attack_bonus","value":1}]',null,1,1,0,3,13,false),
 ('forged-rapier','forged-rapier-construction','Construct Forged Rapier','fabricate','Forge and carefully straighten the slender blade, then fit its mounting collar.','[]',null,2,0,0,5,15,true),
 ('forged-rapier','forged-rapier-snapped-blade','Snapped Blade','repair','Replace the snapped blade and restore the weapon to operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,0,0,2,14,false),
 ('forged-rapier','forged-rapier-bent-point','Bent Rapier Point','repair','Straighten and restore the damaged point.','[{"op":"add","path":"stats.attack_bonus","value":2},{"op":"add","path":"stats.damage_dice_count","value":1}]','[{"op":"add","path":"stats.attack_bonus","value":-2},{"op":"add","path":"stats.damage_dice_count","value":-1}]',1,0,0,1,13,false),
 ('forged-rapier','forged-rapier-honed-point','Honed Point','upgrade','Increase damage by 2.','[{"op":"add","path":"stats.damage_bonus","value":2}]',null,1,0,0,2,14,false),
 ('forged-rapier','forged-rapier-extended-blade','Extended Blade','upgrade','Increase Reach by 5 feet.','[{"op":"add","path":"stats.reach_ft","value":5}]',null,2,0,0,3,15,false),
 ('forged-rapier','forged-rapier-reinforced-blade','Reinforced Blade','upgrade','Increase HP by 2.','[{"op":"add","path":"hp","value":2}]',null,2,0,0,3,14,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r join public.component_definitions d on d.slug=r.device
on conflict (slug) do nothing;

insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('iron-longsword','great-axe','warhammer','spiked-mace','forged-rapier')
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug in ('iron-longsword','great-axe','warhammer','spiked-mace','forged-rapier') and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
