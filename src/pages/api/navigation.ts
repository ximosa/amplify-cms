import type { APIRoute } from 'astro';
import { getServerBackend } from '../../services/backend/server';

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const backend = getServerBackend();
    const { data: pagesType, error: typeError } = await backend.from('content_types')
      .select('id').eq('slug', 'pages').maybeSingle();
    if (typeError) throw typeError;
    if (!pagesType) return Response.json({ items: [] });

    const { data: selected, error: menuError } = await backend.from('site_navigation')
      .select('page_entry_id,position').order('position', { ascending: true });
    if (menuError) throw menuError;
    const ids = (selected ?? []).map(item => item.page_entry_id);
    if (!ids.length) return Response.json({ items: [] });

    const { data: pages, error: pagesError } = await backend.from('content_entries')
      .select('id,title,slug').in('id', ids).eq('content_type_id', pagesType.id).eq('status', 'published');
    if (pagesError) throw pagesError;
    const byId = new Map((pages ?? []).map(page => [page.id, page]));
    const items = (selected ?? []).flatMap(item => {
      const page = byId.get(item.page_entry_id);
      return page ? [{ label: page.title, href: `/pages/${page.slug}` }] : [];
    });
    return Response.json({ items }, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch (error) {
    console.error('[api/navigation] Could not load navigation', error);
    return Response.json({ items: [] }, { status: 500 });
  }
};
