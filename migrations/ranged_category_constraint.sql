begin;
-- Retain the previous accepted category/subcategory combinations so existing
-- discovery cards remain valid while adopting the final player-facing taxonomy.
alter table public.component_definitions
  drop constraint component_definitions_category_subcategory_check;
alter table public.component_definitions
  add constraint component_definitions_category_subcategory_check check (
    (category='power' and subcategory in ('engine','energy_storage','regulator')) or
    (category='movement' and subcategory in ('legs','wheels','treads','balloon','propellers','combustion')) or
    (category='structure' and subcategory in ('chassis','armor')) or
    (category='melee' and subcategory in ('slashing','piercing','bludgeoning')) or
    (category='ranged' and subcategory in ('launcher','repeater','cannon','auto','projector')) or
    (category='defense' and subcategory in ('shield','countermeasure')) or
    (category='utility' and subcategory in ('operator_station','maintenance','manipulation','instrumentation'))
  );
commit;
