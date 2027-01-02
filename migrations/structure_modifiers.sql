-- Structure modifiers: grant usable slots to existing chassis and armor.
-- These changes affect definitions only; no current inventory items are moved.
update public.component_definitions set modifier_slots=greatest(coalesce(modifier_slots,0),2)
where kind='device' and category='structure' and subcategory='chassis';
update public.component_definitions set modifier_slots=greatest(coalesce(modifier_slots,0),case when slug='prototype-plating' then 2 else 1 end)
where kind='device' and category='structure' and subcategory='armor';

with designs(slug,name,subcategory,description,weight,salvage_dc,magical,compatibility,modifier_effects) as (values
('reinforced-crossbeams','Reinforced Crossbeams','chassis','Stout iron crossbeams riveted across a chassis distribute the weight of its attachments over the framework.',1,14,false,'{"subcategories":["chassis"]}'::jsonb,'[{"op":"add","path":"stats.weight_capacity","value":3}]'::jsonb),
('structural-braces','Structural Braces','chassis','Heavy gusset plates and triangular braces reinforce the framework against physical strain.',1,13,false,'{"subcategories":["chassis"]}'::jsonb,'[{"op":"add","path":"stats.constitution","value":2}]'::jsonb),
('hardened-facing','Hardened Facing','armor','A tempered steel facing plate strengthens the outer surface of an armor component.',1,14,false,'{"subcategories":["armor"]}'::jsonb,'[{"op":"add","path":"stats.ac_bonus","value":1}]'::jsonb),
('layered-backing','Layered Backing','armor','Alternate layers of hardwood, iron, and treated leather reinforce the armor against repeated blows.',1,13,false,'{"subcategories":["armor"]}'::jsonb,'[{"op":"add","path":"hp","value":4}]'::jsonb),
('lightweight-mounting-brackets','Lightweight Mounting Brackets','chassis','Hollow forged support brackets replace heavier fixings without compromising structural integrity.',0,14,false,'{"categories":["structure"]}'::jsonb,'[{"op":"add","path":"weight","value":-1,"minimum":1}]'::jsonb)
)
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
select slug,name,'modifier','structure',subcategory,description,'assets/'||slug||'.webp',weight,0,null,'{}'::jsonb,'[]'::jsonb,compatibility,modifier_effects,true,salvage_dc,0,magical,'{}'
from designs on conflict(slug) do nothing;

with recipes(slug,description,scrap,oil,crystals,progress,dc) as (values
('reinforced-crossbeams','Forge the crossbeams and rivet their reinforced mounting plates.',3,0,0,3,14),
('structural-braces','Forge the diagonal braces and fit their corner gussets.',2,0,0,3,14),
('hardened-facing','Hammer, quench, and temper a solid steel armor facing.',3,0,0,3,15),
('layered-backing','Fit the layered backing plates and rivet their leather and timber reinforcement.',2,0,0,2,13),
('lightweight-mounting-brackets','Forge openwork support brackets and carefully remove excess metal without weakening the fixings.',2,0,0,3,15)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug||'-construction','Construct '||d.name,'fabricate',d.id,'{}'::jsonb,r.description,'[]'::jsonb,null,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,true,false
from recipes r join public.component_definitions d on d.slug=r.slug
where not exists(select 1 from public.upgrade_definitions u where u.component_definition_id=d.id and u.action_type='fabricate')
on conflict(slug) do nothing;

insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('reinforced-crossbeams','structural-braces','hardened-facing','layered-backing','lightweight-mounting-brackets')
and not exists(select 1 from public.components c where c.definition_id=d.id);
