begin;
-- A die-step modifier never upgrades a d12 into a d20. Keep it off the
-- Great Axe (and any other slashing blade that already starts at d12).
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'cutting_edge_step')
where kind='device' and category='melee' and subcategory='slashing'
  and (stats->>'damage_die_sides')::integer in (4,6,8,10)
  and not ('cutting_edge_step'=any(coalesce(tags,'{}')));

with designs(slug,name,subcategory,description,weight,salvage_dc,compatibility,modifier_effects) as (values
('counterweight','Counterweight','slashing','A sliding iron balance weight fastened to a weapon’s mounting shaft to make its blows more precise.',1,12,'{"categories":["melee"]}'::jsonb,'[{"op":"add","path":"stats.attack_bonus","value":1}]'::jsonb),
('serrated-edge','Serrated Edge','slashing','A replaceable strip of forged steel cutting teeth fitted to the edge of a massive blade.',1,13,'{"subcategories":["slashing"]}'::jsonb,'[{"op":"add","path":"stats.damage_bonus","value":2}]'::jsonb),
('heavy-cutting-edge','Heavy Cutting Edge','slashing','A thick beveled cutting edge that increases the size of the weapon’s damage dice at the expense of accuracy.',1,14,'{"subcategories":["slashing"],"tags":["cutting_edge_step"]}'::jsonb,'[{"op":"step_damage_die","path":"stats.damage_die_sides","value":1},{"op":"add","path":"stats.attack_bonus","value":-1}]'::jsonb),
('hardened-point','Hardened Point','piercing','A sharply tapered, hardened steel tip designed to pierce thick armor.',0,12,'{"subcategories":["piercing"]}'::jsonb,'[{"op":"add","path":"stats.damage_bonus","value":2}]'::jsonb),
('barbed-hook','Barbed Hook','piercing','A recurved iron hook with heavy barbs and a reinforced mounting collar, designed to catch and drag a target.',1,13,'{"subcategories":["piercing"]}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"barbed_hook","name":"Barbed Hook","description":"On a hit, the target must succeed on a DC 12 Strength saving throw or be pulled 5 ft. toward the scraphulk to an unoccupied space, if one is available.","polarity":"positive","action_rider":true}}]'::jsonb),
('weighted-striking-head','Weighted Striking Head','bludgeoning','A solid, dense iron striking block, designed to increase the force of a bludgeoning weapon’s impact.',2,13,'{"subcategories":["bludgeoning"]}'::jsonb,'[{"op":"step_damage_die","path":"stats.damage_die_sides","value":1}]'::jsonb),
('concussion-head','Concussion Head','bludgeoning','A broad striking cap with concentric compression plates that transfers a concussive shock through its target.',1,14,'{"subcategories":["bludgeoning"]}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"concussion_head","name":"Concussion Head","description":"On a critical hit, the target must succeed on a DC 14 Strength saving throw or fall prone.","polarity":"positive","action_rider":true}}]'::jsonb)
)
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
select slug,name,'modifier','melee',subcategory,description,'assets/'||slug||'.webp',weight,0,null,'{}'::jsonb,'[]'::jsonb,compatibility,modifier_effects,true,salvage_dc,0,false,'{}'
from designs on conflict(slug) do nothing;
with recipes(component_slug,description,scrap,oil,crystals,progress,dc) as (values
('counterweight','Fit and balance the weight and mounting collars.',1,1,0,3,13),
('serrated-edge','Forge the cutting teeth and rivet them to a reinforced mounting strip.',2,0,0,3,13),
('heavy-cutting-edge','Forge and temper the heavy edge and fit its mounting ribs.',3,0,0,4,15),
('hardened-point','Forge, harden and hone the tapered point and its mounting socket.',1,0,0,3,13),
('barbed-hook','Forge the recurved hook and barbs, then fit the reinforced collar.',2,0,0,3,14),
('weighted-striking-head','Cast and reinforce the striking block, then balance its mounting socket.',3,0,0,3,14),
('concussion-head','Fit the compression plates and springs inside the reinforced striking cap.',2,1,0,4,15)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.component_slug||'-construction','Construct '||d.name,'fabricate',d.id,'{}'::jsonb,r.description,'[]'::jsonb,null,r.scrap,r.oil,r.crystals,r.progress,r.dc,true,true,false
from recipes r join public.component_definitions d on d.slug=r.component_slug
on conflict(slug) do nothing;

-- One ready unclaimed sample per modifier. Regional variants are deferred.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('counterweight','serrated-edge','heavy-cutting-edge','hardened-point','barbed-hook','weighted-striking-head','concussion-head')
and not exists(select 1 from public.components c where c.definition_id=d.id);
commit;
