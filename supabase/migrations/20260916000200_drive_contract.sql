-- Gate 1: whole-number ratings 0-10; review/photo remain nullable.
-- Validation fails on incompatible existing data; never rewrite user ratings.
begin;
-- Remove legacy scale coercion so fractional handling input is rejected, not rounded.
alter table public.drives alter column handling type numeric;
alter table public.drives add constraint drives_handling_rating check (handling between 0 and 10 and handling = trunc(handling));
alter table public.drives add constraint drives_power_rating check (power between 0 and 10 and power = trunc(power));
alter table public.drives add constraint drives_sound_rating check (sound between 0 and 10 and sound = trunc(sound));
alter table public.drives add constraint drives_comfort_rating check (comfort between 0 and 10 and comfort = trunc(comfort));
alter table public.drives add constraint drives_looks_rating check (looks between 0 and 10 and looks = trunc(looks));
alter table public.drives add constraint drives_fuel_economy_rating check (fuel_economy between 0 and 10 and fuel_economy = trunc(fuel_economy));
alter table public.drives add constraint drives_ownership_status check (ownership_status in ('owned','borrowed','rented','test_drive','other'));
alter table public.car_suggestions alter column status set default 'pending';
alter table public.car_suggestions add constraint car_suggestions_status check (status in ('pending','approved','rejected'));
commit;
