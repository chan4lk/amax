-- The day a project must be live in production. Insights' risk scan compares it with the project's pace
-- to estimate the risk of missing it. Null = no date set, so no estimate.
alter table delivery.project add column go_live_date date;
