-- A second severe hit to the Gilded Gyre knocks out efficiency, not operation.
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select 'prototype-engine-shattered-conduit-regulator','Shattered Conduit Regulator','repair',d.id,'{}'::jsonb,
 'The regulator has shattered, eliminating Engine Efficiency. Replace the regulator to restore the efficiency permitted by any remaining damage.',
 '[{"op":"restore","path":"stats.efficiency"}]'::jsonb,
 '[{"op":"set","path":"stats.efficiency","value":0}]'::jsonb,
 3,1,2,3,18,d.is_prototype,false,false
from public.component_definitions d where d.slug='prototype-engine'
on conflict (slug) do nothing;
