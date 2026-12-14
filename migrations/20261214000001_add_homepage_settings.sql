INSERT INTO site_settings (key, value, updated_at)
VALUES
  ('homepage_hero_eyebrow',     'IDEAS QUE TOMAN FORMA',                                                              now()),
  ('homepage_hero_title',       'Un lugar para pensar mejor.',                                                        now()),
  ('homepage_hero_subtitle',    'Historias, aprendizajes y preguntas que nos ayudan a ver las cosas desde otro lugar.', now()),
  ('homepage_cta_label',        'Explorar artículos',                                                                 now()),
  ('homepage_cta_href',         '#articulos',                                                                         now()),
  ('homepage_section_eyebrow',  'EL CUADERNO',                                                                        now()),
  ('homepage_section_heading',  'Últimas lecturas',                                                                   now()),
  ('homepage_section_subtext',  'Ideas para llevar contigo. Escritas con calma.',                                     now())
ON CONFLICT (key) DO NOTHING;
