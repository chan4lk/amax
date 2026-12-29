create table delivery.finding (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant(id),
  proposal_id uuid not null references delivery.proposal(id),
  number integer not null check (number > 0),
  fingerprint text not null,
  severity text not null check (severity in ('blocker', 'major', 'minor')),
  class text,
  body text not null check (char_length(body) between 1 and 300),
  file text,
  first_round integer,
  last_round integer,
  state text not null check (state in ('open', 'resolved', 'closed')),
  resolved_round integer,
  closed_by text,
  closed_at timestamptz,
  close_reason text,
  synced_sha text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (proposal_id, fingerprint),
  unique (proposal_id, number),
  check ((state = 'closed') = (closed_at is not null))
);
select core.enable_tenant_rls('delivery.finding');
grant select, insert, update on delivery.finding to amax_app;

alter table delivery.proposal
  add column review_scope text check (review_scope in ('change', 'module-end', 'covered-by')),
  add column review_covered_by text,
  add column review_rounds integer,
  add column review_synced_at timestamptz,
  add column review_commit_at timestamptz;
