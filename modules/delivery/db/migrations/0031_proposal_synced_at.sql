-- 205 review round 1: when a sync last wrote or confirmed a proposal (every path goes through markSyncedRows), so a
-- release note can tell a sync older than the release's last deployment. synced_commit_at is the commit's time, not
-- the sync's. Rows synced before this column existed stay null: their sync time is unknown.
alter table delivery.proposal add column synced_at timestamptz;
