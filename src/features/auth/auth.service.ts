import { getBrowserBackend } from '../../services/backend/browser';

export function getCurrentSession() {
	return getBrowserBackend().auth.getSession();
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
