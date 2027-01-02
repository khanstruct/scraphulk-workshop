begin;
-- Update the rules text without altering any wheel statistics, upgrades, or damage.
update public.component_definitions d
set special_features=(select jsonb_agg(case when f.feature->>'key'='unstable_firing'
then jsonb_set(f.feature,'{description}',to_jsonb('If the scraphulk has moved during its current turn, subsequent attack rolls made during that turn have disadvantage. A functional, mounted Stabilizing Gyroscope suppresses this trait.'::text))
else f.feature end order by f.ord) from jsonb_array_elements(d.special_features) with ordinality f(feature,ord))
where d.category='movement' and d.subcategory='wheels' and d.special_features @> '[{"key":"unstable_firing"}]'::jsonb;

update public.component_definitions d
set special_features=(select jsonb_agg(case when f.feature->>'key'='gyroscopic_stability'
then jsonb_set(f.feature,'{description}',to_jsonb('The scraphulk has advantage on checks and saving throws made to avoid falling prone. While this component is functional and mounted, the scraphulk ignores the Unstable Firing trait of its wheels.'::text))
else f.feature end order by f.ord) from jsonb_array_elements(d.special_features) with ordinality f(feature,ord))
where d.slug='stabilizing-gyroscope' and d.special_features @> '[{"key":"gyroscopic_stability"}]'::jsonb;
commit;
