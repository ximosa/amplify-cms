import { createAmplifyPostsRepository } from './amplify-post.repository';
import { createPostService } from './post.service';
import { sanitizeHtmlInBrowser } from '../editor/browser-sanitizer';
import { getBrowserBackend } from '../../../services/backend/browser';

export const browserPostService = () => createPostService(
	createAmplifyPostsRepository(getBrowserBackend()),
	{ sanitizeContent: sanitizeHtmlInBrowser },
);
