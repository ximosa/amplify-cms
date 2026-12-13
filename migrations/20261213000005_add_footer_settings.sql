insert into public.site_settings (key, value) values
  ('footer_tagline',   'Un espacio para pensar en voz alta.'),
  ('footer_copyright', 'Hecho para leerse sin prisa')
on conflict (key) do nothing;
