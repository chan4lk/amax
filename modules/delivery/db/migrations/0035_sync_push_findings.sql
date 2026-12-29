-- 211 AC-3: the changes whose review findings a push stored, counted apart from updated, so the Repo sync card shows them.
alter table delivery.sync_push add column findings int not null default 0;
