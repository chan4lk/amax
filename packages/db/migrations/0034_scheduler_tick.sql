-- 207 AC-7: when the last tick started, so a stopped scheduler can be seen. One row for the deployment (no tenant: every
-- tenant shares the scheduler), written by each tick.
create table core.scheduler_tick (
  id boolean primary key default true check (id),
  ticked_at timestamptz not null
);
grant select, insert, update on core.scheduler_tick to amax_app;
