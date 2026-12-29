-- 206 AC-1: a proposal is a feature or a fix. A spec proposal's type follows its change's **Type:** line until a person
-- sets it in amax (update_proposal); from then on a sync leaves it, the same rule as owner_set_by_person (0021).
-- Existing proposals become features.
alter table delivery.proposal
  add column type text not null default 'feature' check (type in ('feature', 'fix')),
  add column type_set_by_person boolean not null default false;
