import { createAmplifyContentTypeRepository } from './amplify-content-type.repository';
import { createContentTypeService } from './content-type.service';
import { getBrowserBackend } from '../../../services/backend/browser';
import { getServerBackend, getUserBackend } from '../../../services/backend/server';

export const browserContentTypeService = () =>
  createContentTypeService(createAmplifyContentTypeRepository(getBrowserBackend()));

export const serverContentTypeService = () =>
  createContentTypeService(createAmplifyContentTypeRepository(getServerBackend()));

export const userContentTypeService = (token: string) =>
  createContentTypeService(createAmplifyContentTypeRepository(getUserBackend(token)));