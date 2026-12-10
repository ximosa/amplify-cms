import { getBrowserBackend } from '../../services/backend/browser';

export function resolveSafeAdminNext(rawNext: string | null | undefined): string {
	if (!rawNext) return '/admin';
	const trimmed = rawNext.trim();
	if (!trimmed.startsWith('/admin') || trimmed.startsWith('//') || trimmed.includes('\\')) {
		return '/admin';
	}
	try {
		const parsed = new URL(trimmed, 'https://local.test');
		if (parsed.origin !== 'https://local.test') return '/admin';
		if (parsed.pathname !== '/admin' && !parsed.pathname.startsWith('/admin/')) return '/admin';
		if (parsed.pathname === '/admin/acceso') return '/admin';
		return `${parsed.pathname}${parsed.search}${parsed.hash}`;
	} catch {
		return '/admin';
	}
}

export function getCurrentSession() {
	return getBrowserBackend().auth.getSession();
}

export async function guardAdminSession(nextPath?: string): Promise<boolean> {
	const { data, error } = await getCurrentSession();
	if (error) throw error;
	if (data.session) return true;
	const target = resolveSafeAdminNext(
		nextPath ?? `${window.location.pathname}${window.location.search}`,
	);
	window.location.replace(`/admin/acceso?next=${encodeURIComponent(target)}`);
	return false;
}

export function signIn(email: string, password: string) {
	return getBrowserBackend().auth.signIn.email({ email, password });
}

export function signUp(email: string, password: string) {
	return getBrowserBackend().auth.signUp.email({ email, password });
}

export function signOut() {
	return getBrowserBackend().auth.signOut();
}
