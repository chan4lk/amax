-- 207 AC-9: the workflow run an activity line was written in. Not a foreign key: runs belong to the workflows schema and
-- are pruned sooner than activity.
alter table delivery.activity add column run_id uuid;
