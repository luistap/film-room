-- Team logos as PNG (Nov 23, Luis: option 1 of three; DESIGN.md Platform).
--
-- ESPN serves its stock fantasy-team logos only as SVG, which iOS can't draw from the
-- network. The server (engine/src/filmroom/writer/logos.py) converts each logo once and
-- stores it here under the hash of the SVG, so a file never changes and the app (and later
-- the widgets, through the app group) can cache it for good.
--
-- Public: anyone with a logo's URL can fetch it (ESPN's stock art, no user data). Nobody can
-- list the bucket (no policies on storage.objects for app roles). Only the server writes,
-- with the service role, which bypasses row-level security.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 524288, array['image/png'])
on conflict (id) do nothing;
