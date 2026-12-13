import type { APIRoute } from 'astro';
import { getServerBackend } from '../../services/backend/server';
import { resolvePublicNavItems, type NavigationRow, type PublishedPageRef } from '../../features/navigation/navigation';

export const prerender = false;

const EMPTY = { items: [] };

export const GET: APIRoute = async () => {
	try {
		const backend = getServerBackend();
		const { data: pagesType, error: typeError } = await backend.from('content_types')
			.select('id').eq('slug', 'pages').maybeSingle();
		if (typeError) throw typeError;
		if (!pagesType) return Response.json(EMPTY);

		// Menú asignado a la ubicación Header. Si la migración de menús aún no
		// está aplicada (columna is_header inexistente), se lee el menú
		// principal con el esquema anterior como respaldo.
		let rows = (await backend.from('site_navigation')
			.select('page_entry_id,label,url,open_new_tab,position')
			.eq('is_header', true)
			.order('position', { ascending: true }));
		if (rows.error && (rows.error as { code?: string }).code === '42703') {
			const legacy = await backend.from('site_navigation')
				.select('page_entry_id,position')
				.order('position', { ascending: true });
			if (legacy.error) throw legacy.error;
			rows = {
				data: (legacy.data ?? []).map(row => ({ ...row, label: null, url: null, open_new_tab: false })),
				error: null,
			} as unknown as typeof rows;
		}
		if (rows.error) throw rows.error;

		const ordered = (rows.data ?? []) as Array<NavigationRow & { position: number }>;
		const ids = ordered
			.map(row => row.page_entry_id)
			.filter((id): id is number => id != null);
		if (!ids.length && !ordered.some(row => row.page_entry_id == null)) {
			return Response.json(EMPTY, { headers: { 'Cache-Control': 'public, max-age=60' } });
		}

		let pagesById = new Map<number, PublishedPageRef>();
		if (ids.length) {
			const { data: pages, error: pagesError } = await backend.from('content_entries')
				.select('id,title,slug').in('id', ids).eq('content_type_id', pagesType.id).eq('status', 'published');
			if (pagesError) throw pagesError;
			pagesById = new Map((pages ?? []).map(page => [page.id, { title: page.title, slug: page.slug }]));
		}

		const items = resolvePublicNavItems(ordered, pagesById);
		return Response.json({ items }, { headers: { 'Cache-Control': 'public, max-age=60' } });
	} catch (error) {
		console.error('[api/navigation] Could not load navigation', error);
		return Response.json(EMPTY, { status: 500 });
	}
};
