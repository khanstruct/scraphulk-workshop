-- Defense modifiers: compatibility, fabrication recipes, and individual salvage cards.
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'powered_countermeasure')
where kind='device' and category='defense' and subcategory='countermeasure' and base_energy_cost>0
and not ('powered_countermeasure'=any(coalesce(tags,'{}')));
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'layered_protection'),modifier_slots=greatest(1,modifier_slots)
where kind='device' and slug in ('buffer-shell','reinforced-cage','ablative-plating')
and not ('layered_protection'=any(coalesce(tags,'{}')));

with designs(slug,name,subcategory,description,weight,salvage_dc,magical,compatibility,modifier_effects) as (values
('reinforced-shield-rim','Reinforced Shield Rim','shield','A heavy rim of reinforced iron fitted around a shield to turn aside heavier blows.',1,13,false,'{"subcategories":["shield"]}'::jsonb,'[{"op":"add","path":"stats.reaction_ac_bonus","value":1},{"op":"add","path":"stats.ranged_reaction_ac_bonus","value":1,"if_positive":true}]'::jsonb),
('reflective-runic-inlay','Reflective Runic Inlay','shield','Polished silver runes and a small conduit crystal that divert magical projectiles from a raised shield.',0,14,true,'{"subcategories":["shield"]}'::jsonb,'[{"op":"add","path":"stats.ranged_spell_reaction_ac_bonus","value":1}]'::jsonb),
('armored-housing','Armored Housing','countermeasure','A stout iron casing with reinforced mounting flanges that protects a defensive mechanism from component damage.',1,13,false,'{"subcategories":["countermeasure"]}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"durable","name":"Durable","polarity":"positive","description":"Halves this component’s relative chance of being selected for component damage, after applying Vulnerability."}}]'::jsonb),
('quick-release-mechanism','Quick-Release Mechanism','countermeasure','A spring-loaded lever and latch assembly allowing powered countermeasures to activate with less energy.',1,14,false,'{"subcategories":["countermeasure"],"tags":["powered_countermeasure"]}'::jsonb,'[{"op":"add","path":"base_energy_cost","value":-1}]'::jsonb),
('additional-protective-layer','Additional Protective Layer','countermeasure','A sacrificial lattice of iron plates that adds another expendable layer to a protective device.',1,13,false,'{"subcategories":["countermeasure"],"tags":["layered_protection"]}'::jsonb,'[{"op":"add","path":"stats.protection_slots","value":1}]'::jsonb)
)
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
select slug,name,'modifier','defense',subcategory,description,'assets/'||slug||'.webp',weight,0,null,'{}'::jsonb,'[]'::jsonb,compatibility,modifier_effects,true,salvage_dc,0,magical,'{}'
from designs on conflict(slug) do nothing;

with recipes(slug,description,scrap,oil,crystals,progress,dc) as (values
('reinforced-shield-rim','Forge a sturdy curved rim and fit its reinforced brackets.',2,0,0,3,13),
('reflective-runic-inlay','Engrave the polished rune strips and bind them to a conduit crystal.',1,0,1,3,15),
('armored-housing','Forge a protective casing and its mounting flanges.',2,0,0,3,14),
('quick-release-mechanism','Assemble and lubricate the spring-loaded lever and latch.',1,1,0,3,14),
('additional-protective-layer','Forge and assemble a replaceable sacrificial lattice.',2,0,0,3,13)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug||'-construction','Construct '||d.name,'fabricate',d.id,'{}'::jsonb,r.description,'[]'::jsonb,null,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,true,false
from recipes r join public.component_definitions d on d.slug=r.slug
where not exists(select 1 from public.upgrade_definitions u where u.component_definition_id=d.id and u.action_type='fabricate')
on conflict(slug) do nothing;

insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('reinforced-shield-rim','reflective-runic-inlay','armored-housing','quick-release-mechanism','additional-protective-layer')
and not exists(select 1 from public.components c where c.definition_id=d.id);

-- The host, rather than the undamageable modifier, records the additional spent layer.
with layers as (
 select d.id,d.slug,d.is_prototype,(d.stats->>'protection_slots')::integer+1 as layer
 from public.component_definitions d where d.slug in ('buffer-shell','reinforced-cage','ablative-plating')
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select slug||'-spent-layer-'||layer,'Spent Additional Protective Layer','repair',id,'{}'::jsonb,'Restore the additional protective layer.',
jsonb_build_array(jsonb_build_object('op','set','path','stats.protection_'||layer||'_spent','value',false)),
jsonb_build_array(jsonb_build_object('op','set','path','stats.protection_'||layer||'_spent','value',true)),
2,0,0,1,13,is_prototype,false,false
from layers on conflict(slug) do nothing;
