import { createAmplifyPostsRepository } from './amplify-post.repository';
import { createPostService } from './post.service';
import { getServerBackend, getUserBackend } from '../../../services/backend/server';

export const serverPostService = () => createPostService(createAmplifyPostsRepository(
	getServerBackend(),
));
export const userPostService = (token: string) => createPostService(createAmplifyPostsRepository(
	getUserBackend(token),
));
