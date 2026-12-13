import type { APIRoute } from 'astro';
import { apiErrorResponse, apiValidationResponse } from '../../../../core/api-response';
import { serverTagRepository } from '../../../../features/tags/compose';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  const page = Number(url.searchParams.get('page') ?? '1');
  const pageSize = Number(url.searchParams.get('limit') ?? '10');
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) return apiValidationResponse('page debe ser un entero positivo.');
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) return apiValidationResponse('limit debe estar entre 1 y 100.');
  try {
    const result = await serverTagRepository().findPostsBySlug(params.slug ?? '', page, pageSize);
    if (!result.tag) return Response.json({ error: { code: 'TAG_NOT_FOUND', message: 'Etiqueta no encontrada.' } }, { status: 404 });
    return Response.json(result, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch (error) { return apiErrorResponse(error); }
};
