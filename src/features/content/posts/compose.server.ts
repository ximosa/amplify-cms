import { createAmplifyPostsRepository } from './amplify-post.repository';
import { createPostService } from './post.service';
import { sanitizePostContent } from '../editor/content-sanitizer';
import { getServerBackend, getUserBackend } from '../../../services/backend/server';

export const serverPostService = () => createPostService(
	createAmplifyPostsRepository(getServerBackend()),
	{ sanitizeContent: sanitizePostContent },
);
export const userPostService = (token: string) => createPostService(
	createAmplifyPostsRepository(getUserBackend(token)),
	{ sanitizeContent: sanitizePostContent },
);
