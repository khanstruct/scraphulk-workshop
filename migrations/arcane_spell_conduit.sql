begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('arcane-spell-conduit','Arcane Spell Conduit','device','utility','instrumentation',
 'A faceted conduit crystal suspended within engraved brass focusing collars. Its arcane conductors allow a spellcaster at a connected operator station to weave their personal magic into the scraphulk itself.',
 'assets/arcane-spell-conduit.webp',2,5,5,
 '{"action_name":"Channel Spell","activation_type":"action","spell_channeling":true,"action_description":"When casting an eligible spell with a casting time of an action or bonus action, the linked operator can channel it through the conduit. The spell affects the scraphulk instead of the caster."}'::jsonb,
 '[{"key":"spell_channeling","name":"Spell Channeling","polarity":"positive","description":"A seated operator connected to this conduit can channel a spell with a range of Self that targets only the caster, causing it to affect the scraphulk instead. Spells that merely originate from the caster, such as cones or other areas of effect, are not eligible. Spend the listed Energy Cost once per casting, in addition to the spell’s normal casting time, spell slot (if required), components and other requirements. The caster maintains concentration, if required, and the spell retains its normal duration. The DM adjudicates effects that cannot reasonably apply to a scraphulk."},{"key":"fragile","name":"Fragile","polarity":"negative","description":"This component has +1 Vulnerability."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,1,true,'{}')
on conflict (slug) do nothing;

with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('arcane-spell-conduit-construction','Construct Arcane Spell Conduit','fabricate','Cut and align the conduit crystal, forge the focusing collars, and bind the arcane conductors to the mounting contacts.','[]',null,2,0,1,6,16,true),
 ('arcane-spell-conduit-fractured-crystal','Fractured Conduit Crystal','repair','Replace the fractured crystal and rebind the arcane conductors. Until repaired, the conduit is inoperable.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,0,1,2,15,false),
 ('arcane-spell-conduit-refined-focus','Refined Focus','upgrade','Reduce the conduit’s base Energy Cost by 1.','[{"op":"add","path":"base_energy_cost","value":-1}]',null,1,0,1,3,16,false),
 ('arcane-spell-conduit-protective-cage','Reinforced Crystal Cage','upgrade','Remove the Fragile trait.','[{"op":"remove_key","path":"special_features","value":"fragile"}]',null,2,0,0,3,14,false),
 ('arcane-spell-conduit-reinforced-housing','Reinforced Housing','upgrade','Increase the conduit’s HP contribution by 2.','[{"op":"add","path":"hp","value":2}]',null,2,0,0,3,14,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='arcane-spell-conduit'
on conflict (slug) do nothing;

insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='arcane-spell-conduit'
and not exists(select 1 from public.components c where c.definition_id=d.id);

insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='arcane-spell-conduit' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
