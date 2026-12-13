/**
 * Utilidades de interfaz compartidas por las vistas del panel de administración.
 * Solo se ejecutan en el navegador (scripts de las páginas de /admin).
 */

export type AdminNoticeTone = 'info' | 'success' | 'error';

export const ADMIN_STATUS_LABELS: Record<string, string> = {
	published: 'Publicado',
	draft: 'Borrador',
	scheduled: 'Programado',
	review: 'En revisión',
	archived: 'Archivado',
};

export function adminStatusLabel(status: string): string {
	return ADMIN_STATUS_LABELS[status] ?? status;
}

export function adminStatusBadge(status: string): HTMLSpanElement {
	const badge = document.createElement('span');
	badge.className = `wp-badge ${status in ADMIN_STATUS_LABELS ? status : 'draft'}`;
	badge.textContent = adminStatusLabel(status);
	return badge;
}

const dateFormat = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

export function formatAdminDate(value: string | null | undefined): string {
	if (!value) return '—';
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

export function adminSlugify(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

export function adminNotice(selector = '#notice') {
	const element = document.querySelector<HTMLElement>(selector);

	const set = (message: string, tone: AdminNoticeTone = 'info'): void => {
		if (!element) return;
		element.textContent = message;
		element.hidden = false;
		element.classList.toggle('error', tone === 'error');
		element.classList.toggle('success', tone === 'success');
	};

	const clear = (): void => {
		if (!element) return;
		element.textContent = '';
		element.hidden = true;
		element.classList.remove('error', 'success');
	};

	return { element, set, clear };
}

export function emptyTableRow(columns: number, message: string): HTMLTableRowElement {
	const row = document.createElement('tr');
	const cell = document.createElement('td');
	cell.colSpan = columns;
	cell.className = 'wp-empty';
	cell.textContent = message;
	row.append(cell);
	return row;
}
