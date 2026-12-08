alter table public.team_applications
  add column steam_profile text not null default '' check (char_length(steam_profile) <= 200),
  add column previous_teams text not null default '' check (char_length(previous_teams) <= 300),
  add column has_microphone boolean not null default false;