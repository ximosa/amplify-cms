INSERT INTO public.site_settings (key, value, updated_at)
VALUES
  ('homepage_hero_image_key',       '',                                                                                 now()),
  ('homepage_about_eyebrow',        'SOBRE EL PROYECTO',                                                                now()),
  ('homepage_about_title',          'Historias que merecen quedarse',                                                  now()),
  ('homepage_about_body',           'Un espacio personal para publicar ideas, aprendizajes y preguntas con calma, sin prisas ni ruido. Cada artículo nace de una nota y crece hasta convertirse en una lectura que merece la pena.', now()),
  ('homepage_about_image_key',      '',                                                                                 now()),
  ('homepage_feature_1_title',      'Lecturas sin prisa',                                                               now()),
  ('homepage_feature_1_text',       'Artículos breves y cuidados, para leer con calma y volver a ellos.',               now()),
  ('homepage_feature_2_title',      'Ideas que toman forma',                                                            now()),
  ('homepage_feature_2_text',       'Del borrador a la publicación, cada texto sigue su propio ritmo.',                 now()),
  ('homepage_feature_3_title',      'Imágenes con intención',                                                           now()),
  ('homepage_feature_3_text',       'Fotografías y recursos visuales alojados en tu propio S3.',                        now()),
  ('homepage_feature_4_title',      'Tu espacio, tus reglas',                                                           now()),
  ('homepage_feature_4_text',       'Un CMS sencillo y directo, sin dependencias innecesarias.',                        now()),
  ('homepage_cta2_title',           'Empieza a leer',                                                                   now()),
  ('homepage_cta2_text',            'Explora las últimas lecturas del cuaderno y encuentra algo que te acompañe.',      now()),
  ('homepage_cta2_label',           'Ver artículos',                                                                    now()),
  ('homepage_cta2_href',            '#articulos',                                                                       now()),
  ('homepage_cta2_image_key',       '',                                                                                 now())
ON CONFLICT (key) DO NOTHING;
