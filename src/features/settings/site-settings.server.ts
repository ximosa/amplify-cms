import { siteConfig } from '../../config/site';
import { getServerBackend } from '../../services/backend/server';

export interface SiteSettings {
	site_title: string;
	site_description: string;
}

const DEFAULT_SETTINGS: SiteSettings = {
	site_title: siteConfig.name,
	site_description: siteConfig.description,
};

/**
 * Lee los ajustes del sitio desde `site_settings`. Ante cualquier problema
 * (tabla aún sin crear, backend no configurado, sin conexión) devuelve los
 * valores de `siteConfig`, para que el render público nunca se rompa por
 * la ausencia de la tabla.
 */
export async function getSiteSettings(): Promise<SiteSettings> {
	try {
		const { data, error } = await getServerBackend()
			.from('site_settings')
			.select('key,value')
			.in('key', ['site_title', 'site_description']);
		if (error || !data?.length) return { ...DEFAULT_SETTINGS };
		const map = Object.fromEntries(data.map(row => [row.key, row.value]));
		return {
			site_title: typeof map['site_title'] === 'string' && map['site_title'].trim()
				? map['site_title']
				: DEFAULT_SETTINGS.site_title,
			site_description: typeof map['site_description'] === 'string'
				? map['site_description']
				: DEFAULT_SETTINGS.site_description,
		};
	} catch {
		return { ...DEFAULT_SETTINGS };
	}
}
