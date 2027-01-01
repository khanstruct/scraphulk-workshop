begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('emberbrand-sword','Emberbrand Sword','device','melee','slashing',
 'An enormous rune-etched blade with a flame conduit crystal secured near its reinforced mounting tang. When wielded, the crystal wreathes the cutting edges in magical flame.',
 'assets/emberbrand-sword.webp',2,4,null,
 '{"reach_ft":5,"damage_type":"slashing","attack_bonus":5,"damage_bonus":0,"damage_die_sides":8,"damage_dice_count":2,"extra_damage_type":"fire","extra_damage_dice_count":1,"extra_damage_die_sides":6,"extra_damage_bonus":0,"extra_damage_enabled":true}'::jsonb,
 '[{"key":"flamebound","name":"Flamebound","polarity":"positive","description":"The blade ignites when making a melee attack, dealing the listed additional fire damage along with its slashing damage."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,16,2,true,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('emberbrand-sword-construction','Construct Emberbrand Sword','fabricate','Forge the blade and mount, inscribe its flame runes and fit the conduit crystal.','[]',null,3,0,1,6,16,true),
 ('emberbrand-sword-fractured-blade','Fractured Blade','repair','Replace the shattered blade and restore the weapon to operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,0,0,2,14,false),
 ('emberbrand-sword-cracked-flame-conduit','Cracked Flame Conduit','repair','Replace the damaged crystal to restore flamebound fire damage.','[{"op":"set","path":"stats.extra_damage_enabled","value":true}]','[{"op":"set","path":"stats.extra_damage_enabled","value":false},{"op":"remove_key","path":"special_features","value":"flamebound"}]',1,0,1,2,15,false),
 ('emberbrand-sword-tempered-edge','Tempered Edge','upgrade','Increase slashing damage by 2.','[{"op":"add","path":"stats.damage_bonus","value":2}]',null,2,0,0,3,14,false),
 ('emberbrand-sword-amplified-flame-runes','Amplified Flame Runes','upgrade','Increase fire damage by 1d6.','[{"op":"add","path":"stats.extra_damage_dice_count","value":1}]',null,1,0,1,3,17,false),
 ('emberbrand-sword-reinforced-tang','Reinforced Tang','upgrade','Increase HP by 2.','[{"op":"add","path":"hp","value":2}]',null,2,0,0,3,14,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='emberbrand-sword'
on conflict (slug) do nothing;
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='emberbrand-sword'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='emberbrand-sword' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
