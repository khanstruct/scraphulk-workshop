-- The moving arm, or the movement action for a charge, provides the energy.
update public.component_definitions
set base_energy_cost=null, stats=stats-'action_energy_cost'
where category='melee' and kind='device';
update public.components c
set energy_cost_override=null, stats_overrides=coalesce(c.stats_overrides,'{}'::jsonb)-'action_energy_cost'
from public.component_definitions d
where c.definition_id=d.id and d.category='melee' and d.kind='device'
 and (c.energy_cost_override is not null or c.stats_overrides ? 'action_energy_cost');
