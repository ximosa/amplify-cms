import { createAmplifyTagRepository } from './amplify-tag.repository';
import { getBrowserBackend } from '../../services/backend/browser';
import { getServerBackend, getUserBackend } from '../../services/backend/server';

export const browserTagRepository = () => createAmplifyTagRepository(getBrowserBackend());
export const serverTagRepository = () => createAmplifyTagRepository(getServerBackend());
export const userTagRepository = (token: string) => createAmplifyTagRepository(getUserBackend(token));
