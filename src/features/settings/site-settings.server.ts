import { siteConfig } from '../../config/site';
import { getServerBackend } from '../../services/backend/server';

export interface SiteSettings {
	site_title: string;
	site_description: string;
	footer_tagline: string;
	footer_copyright: string;
	homepage_hero_eyebrow: string;
	homepage_hero_title: string;
	homepage_hero_subtitle: string;
	homepage_cta_label: string;
	homepage_cta_href: string;
	homepage_section_eyebrow: string;
	homepage_section_heading: string;
	homepage_section_subtext: string;
}

const DEFAULT_SETTINGS: SiteSettings = {
	site_title: siteConfig.name,
	site_description: siteConfig.description,
	footer_tagline: 'Un espacio para pensar en voz alta.',
	footer_copyright: 'Hecho para leerse sin prisa',
	homepage_hero_eyebrow: 'IDEAS QUE TOMAN FORMA',
	homepage_hero_title: 'Un lugar para pensar mejor.',
	homepage_hero_subtitle: 'Historias, aprendizajes y preguntas que nos ayudan a ver las cosas desde otro lugar.',
	homepage_cta_label: 'Explorar artículos',
	homepage_cta_href: '#articulos',
	homepage_section_eyebrow: 'EL CUADERNO',
	homepage_section_heading: 'Últimas lecturas',
	homepage_section_subtext: 'Ideas para llevar contigo. Escritas con calma.',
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
			.in('key', [
				'site_title',
				'site_description',
				'footer_tagline',
				'footer_copyright',
				'homepage_hero_eyebrow',
				'homepage_hero_title',
				'homepage_hero_subtitle',
				'homepage_cta_label',
				'homepage_cta_href',
				'homepage_section_eyebrow',
				'homepage_section_heading',
				'homepage_section_subtext',
			]);
		if (error || !data?.length) return { ...DEFAULT_SETTINGS };
		const map = Object.fromEntries(data.map(row => [row.key, row.value]));
		return {
			site_title: typeof map['site_title'] === 'string' && map['site_title'].trim()
				? map['site_title']
				: DEFAULT_SETTINGS.site_title,
			site_description: typeof map['site_description'] === 'string'
				? map['site_description']
				: DEFAULT_SETTINGS.site_description,
			footer_tagline: typeof map['footer_tagline'] === 'string'
				? map['footer_tagline']
				: DEFAULT_SETTINGS.footer_tagline,
			footer_copyright: typeof map['footer_copyright'] === 'string'
				? map['footer_copyright']
				: DEFAULT_SETTINGS.footer_copyright,
			homepage_hero_eyebrow: typeof map['homepage_hero_eyebrow'] === 'string'
				? map['homepage_hero_eyebrow']
				: DEFAULT_SETTINGS.homepage_hero_eyebrow,
			homepage_hero_title: typeof map['homepage_hero_title'] === 'string'
				? map['homepage_hero_title']
				: DEFAULT_SETTINGS.homepage_hero_title,
			homepage_hero_subtitle: typeof map['homepage_hero_subtitle'] === 'string'
				? map['homepage_hero_subtitle']
				: DEFAULT_SETTINGS.homepage_hero_subtitle,
			homepage_cta_label: typeof map['homepage_cta_label'] === 'string'
				? map['homepage_cta_label']
				: DEFAULT_SETTINGS.homepage_cta_label,
			homepage_cta_href: typeof map['homepage_cta_href'] === 'string'
				? map['homepage_cta_href']
				: DEFAULT_SETTINGS.homepage_cta_href,
			homepage_section_eyebrow: typeof map['homepage_section_eyebrow'] === 'string'
				? map['homepage_section_eyebrow']
				: DEFAULT_SETTINGS.homepage_section_eyebrow,
			homepage_section_heading: typeof map['homepage_section_heading'] === 'string'
				? map['homepage_section_heading']
				: DEFAULT_SETTINGS.homepage_section_heading,
			homepage_section_subtext: typeof map['homepage_section_subtext'] === 'string'
				? map['homepage_section_subtext']
				: DEFAULT_SETTINGS.homepage_section_subtext,
		};
	} catch {
		return { ...DEFAULT_SETTINGS };
	}
}
