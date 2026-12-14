import type { APIRoute } from 'astro';
import { AppError, normalizeBackendError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { requiredAuthorizationToken } from '../../core/auth-token';
import { hasPermission } from '../../core/permissions';
import { getUserRoleSlugs } from '../../features/roles/compose';
import { getUserBackend } from '../../services/backend/server';
import { getSiteSettings } from '../../features/settings/site-settings.server';

export const prerender = false;

const TITLE_MAX_LENGTH = 100;
const DESCRIPTION_MAX_LENGTH = 300;
const FOOTER_MAX_LENGTH = 160;

const HOMEPAGE_FIELDS = [
	{ key: 'homepage_hero_eyebrow', max: 80, label: 'El eyebrow del hero' },
	{ key: 'homepage_hero_title', max: 200, label: 'El título principal del hero' },
	{ key: 'homepage_hero_subtitle', max: 400, label: 'El subtítulo del hero' },
	{ key: 'homepage_cta_label', max: 80, label: 'El texto del botón CTA' },
	{ key: 'homepage_cta_href', max: 300, label: 'La URL del botón CTA' },
	{ key: 'homepage_section_eyebrow', max: 80, label: 'El eyebrow de la sección de artículos' },
	{ key: 'homepage_section_heading', max: 200, label: 'El título de la sección de artículos' },
	{ key: 'homepage_section_subtext', max: 400, label: 'El subtexto de la sección de artículos' },
] as const;

async function readJson(request: Request): Promise<unknown> {
	try { return await request.json(); }
	catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
}

/** Ajustes públicos del sitio (sin autenticación). */
export const GET: APIRoute = async () => {
	try {
		const settings = await getSiteSettings();
		return Response.json({ settings });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

/** Actualiza los ajustes del sitio. Requiere sesión con rol super_admin. */
export const PUT: APIRoute = async ({ request }) => {
	try {
		const token = requiredAuthorizationToken(request);
		const userRoles = await getUserRoleSlugs(token);
		if (!hasPermission(userRoles, 'site:configure')) {
			return Response.json(
				{ error: { code: 'INSUFFICIENT_ROLE', message: 'No tienes permisos para cambiar los ajustes.' } },
				{ status: 403 },
			);
		}

		const body = (await readJson(request)) as {
			site_title?: unknown;
			site_description?: unknown;
			footer_tagline?: unknown;
			footer_copyright?: unknown;
			homepage_hero_eyebrow?: unknown;
			homepage_hero_title?: unknown;
			homepage_hero_subtitle?: unknown;
			homepage_cta_label?: unknown;
			homepage_cta_href?: unknown;
			homepage_section_eyebrow?: unknown;
			homepage_section_heading?: unknown;
			homepage_section_subtext?: unknown;
		};
		const rows: Array<{ key: string; value: string; updated_at: string }> = [];
		const now = new Date().toISOString();

		if (body.site_title !== undefined) {
			if (typeof body.site_title !== 'string' || !body.site_title.trim()) {
				return apiValidationResponse('El título del sitio no puede estar vacío.');
			}
			if (body.site_title.trim().length > TITLE_MAX_LENGTH) {
				return apiValidationResponse(`El título del sitio no puede superar los ${TITLE_MAX_LENGTH} caracteres.`);
			}
			rows.push({ key: 'site_title', value: body.site_title.trim(), updated_at: now });
		}

		if (body.site_description !== undefined) {
			if (typeof body.site_description !== 'string') {
				return apiValidationResponse('La descripción del sitio debe ser un texto.');
			}
			if (body.site_description.trim().length > DESCRIPTION_MAX_LENGTH) {
				return apiValidationResponse(`La descripción del sitio no puede superar los ${DESCRIPTION_MAX_LENGTH} caracteres.`);
			}
			rows.push({ key: 'site_description', value: body.site_description.trim(), updated_at: now });
		}

		if (body.footer_tagline !== undefined) {
			if (typeof body.footer_tagline !== 'string') {
				return apiValidationResponse('El lema del pie de página debe ser un texto.');
			}
			if (body.footer_tagline.trim().length > FOOTER_MAX_LENGTH) {
				return apiValidationResponse(`El lema del pie de página no puede superar los ${FOOTER_MAX_LENGTH} caracteres.`);
			}
			rows.push({ key: 'footer_tagline', value: body.footer_tagline.trim(), updated_at: now });
		}

		if (body.footer_copyright !== undefined) {
			if (typeof body.footer_copyright !== 'string') {
				return apiValidationResponse('El texto de copyright debe ser un texto.');
			}
			if (body.footer_copyright.trim().length > FOOTER_MAX_LENGTH) {
				return apiValidationResponse(`El texto de copyright no puede superar los ${FOOTER_MAX_LENGTH} caracteres.`);
			}
			rows.push({ key: 'footer_copyright', value: body.footer_copyright.trim(), updated_at: now });
		}

		for (const field of HOMEPAGE_FIELDS) {
			const value = body[field.key];
			if (value === undefined) continue;
			if (typeof value !== 'string') {
				return apiValidationResponse(`${field.label} debe ser un texto.`);
			}
			if (value.trim().length > field.max) {
				return apiValidationResponse(`${field.label} no puede superar los ${field.max} caracteres.`);
			}
			rows.push({ key: field.key, value: value.trim(), updated_at: now });
		}

		if (rows.length === 0) {
			return apiValidationResponse('No hay ajustes que guardar.');
		}

		const { error } = await getUserBackend(token)
			.from('site_settings')
			.upsert(rows, { onConflict: 'key' });
		if (error) throw normalizeBackendError(error);

		return Response.json({ ok: true });
	} catch (error) {
		return apiErrorResponse(error);
	}
};
