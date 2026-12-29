-- 210 AC-4: a known issue's customer wording, given by a person in chat. The sync never writes it, so it survives a sync.
alter table delivery.finding add column wording text check (char_length(wording) between 1 and 300);
