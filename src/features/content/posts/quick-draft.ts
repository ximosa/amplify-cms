function normalizeSlugPart(value: string, maximum: number): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, maximum)
		.replace(/-+$/g, '');
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

/**
 * Genera un slug legible para un borrador rápido. El sufijo evita colisiones
 * con borradores de otros usuarios que RLS no permite consultar.
 */
export function buildQuickDraftSlug(title: string, suffix?: string): string {
	const base = normalizeSlugPart(title, 60) || 'borrador';
	const tail = suffix ? normalizeSlugPart(suffix, 12) : '';
	return tail ? `${base}-${tail}` : base;
}

/**
 * Convierte texto plano del borrador rápido en HTML seguro y sanitizable por el
 * servicio de posts. Cada bloque separado por una línea en blanco es un párrafo.
 */
export function quickDraftHtml(content: string): string | null {
	const trimmed = content.trim();
	if (!trimmed) return null;
	return trimmed
		.split(/\n{2,}/)
		.map(paragraph => `<p>${paragraph.split('\n').map(escapeHtml).join('<br>')}</p>`)
		.join('');
}
