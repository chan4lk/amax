-- 205 (PRD v1.1 FR-07): the address an environment is reached at, set in chat, printed in the release note's
-- Environment URL section. Null leaves the section out.
alter table delivery.environment add column url text check (url is null or (length(url) <= 500 and url ~* '^https?://[^[:space:]]+$'));
