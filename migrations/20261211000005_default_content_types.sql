-- Tipos de contenido y campos por defecto del sistema

insert into public.content_types (name, slug, description, is_system) values
  ('Páginas', 'pages', 'Páginas estáticas del sitio (Acerca de, Contacto, etc.)', true),
  ('Portafolio', 'portfolio', 'Proyectos y trabajos destacados', true);

insert into public.content_fields (content_type_id, name, slug, field_type, required, position) values
  -- Campos para Páginas
  ((select id from public.content_types where slug = 'pages'), 'Título', 'title', 'text', true, 1),
  ((select id from public.content_types where slug = 'pages'), 'Contenido', 'content', 'rich_text', true, 2),
  ((select id from public.content_types where slug = 'pages'), 'Imagen destacada', 'featured_image', 'image', false, 3),
  -- Campos para Portafolio
  ((select id from public.content_types where slug = 'portfolio'), 'Título del proyecto', 'title', 'text', true, 1),
  ((select id from public.content_types where slug = 'portfolio'), 'Descripción', 'description', 'textarea', true, 2),
  ((select id from public.content_types where slug = 'portfolio'), 'Cliente', 'client', 'text', false, 3),
  ((select id from public.content_types where slug = 'portfolio'), 'Fecha del proyecto', 'project_date', 'date', false, 4),
  ((select id from public.content_types where slug = 'portfolio'), 'Imagen del proyecto', 'project_image', 'image', false, 5);