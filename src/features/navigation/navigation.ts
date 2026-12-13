/**
 * Resolución de los elementos del menú público (ubicación Header) a partir
 * de las filas de `site_navigation`. Función pura y compartida por el
 * endpoint `/api/navigation` y los tests.
 */

export interface NavigationRow {
	page_entry_id: number | null;
	label: string | null;
	url: string | null;
	open_new_tab: boolean;
}

export interface PublishedPageRef {
	title: string;
	slug: string;
}

export interface PublicNavItem {
	label: string;
	href: string;
	openNewTab: boolean;
}

/** Solo se permiten rutas internas (`/…`, sin `//`) o URLs http(s) absolutas. */
export function isSafeNavHref(href: string): boolean {
	const value = href.trim();
	if (!value || /[\u0000-\u001f\u007f\\]/.test(value)) return false;
	if (value.startsWith('/')) return !value.startsWith('//');
	try {
		const parsed = new URL(value);
		return parsed.protocol === 'http:' || parsed.protocol === 'https:';
	} catch {
		return false;
	}
}

/**
 * Convierte las filas ordenadas del menú del Header en elementos públicos.
 * Las páginas solo aparecen si están publicadas (deben venir en `pagesById`);
 * los enlaces personalizados exigen etiqueta y URL segura.
 */
export function resolvePublicNavItems(
	rows: NavigationRow[],
	pagesById: Map<number, PublishedPageRef>,
): PublicNavItem[] {
	const items: PublicNavItem[] = [];
	for (const row of rows) {
		if (row.page_entry_id != null) {
			const page = pagesById.get(row.page_entry_id);
			if (!page) continue;
			const label = row.label?.trim() || page.title;
			items.push({ label, href: `/pages/${page.slug}`, openNewTab: row.open_new_tab });
			continue;
		}
		const label = row.label?.trim() ?? '';
		const href = row.url?.trim() ?? '';
		if (!label || !isSafeNavHref(href)) continue;
		items.push({ label, href, openNewTab: row.open_new_tab });
	}
	return items;
}
