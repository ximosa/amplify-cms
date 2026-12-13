import type { APIRoute } from 'astro';
import { AppError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { requiredAuthorizationToken } from '../../core/auth-token';
import { hasRole } from '../../core/permissions';
import { getUserRoleSlugs } from '../../features/roles/compose';
import { serverTagRepository, userTagRepository } from '../../features/tags/compose';
import { validateTagInput } from '../../features/tags/tag.service';
import { getUserBackend } from '../../services/backend/server';

export const prerender = false;

async function requireTagManager(request: Request) {
  const token = requiredAuthorizationToken(request);
  const roles = await getUserRoleSlugs(token);
  if (!hasRole(roles, 'super_admin')) {
    throw new AppError('No tienes permisos para gestionar etiquetas. Se requiere Super Administrador.', 'INSUFFICIENT_ROLE', 403);
  }
  return { token, service: userTagRepository(token) };
}

async function readJson(request: Request): Promise<unknown> {
  try { return await request.json(); }
  catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
}

export const GET: APIRoute = async ({ url }) => {
  try {
    const repository = serverTagRepository();
    const slug = url.searchParams.get('slug');
    if (slug) {
      const tag = await repository.findBySlug(slug);
      return tag ? Response.json({ tag }) : Response.json({ error: { code: 'TAG_NOT_FOUND', message: 'Etiqueta no encontrada.' } }, { status: 404 });
    }
    const tags = await repository.list();
    const tagOptions = tags.map(({ id, name }) => ({ value: id, label: name }));
    return Response.json({ tags, tagOptions }, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch (error) { return apiErrorResponse(error); }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const { token, service } = await requireTagManager(request);
    const input = validateTagInput(await readJson(request));
    const { data: contentType, error } = await getUserBackend(token)
      .from('content_types').select('id').eq('id', input.content_type_id).maybeSingle();
    if (error) throw error;
    if (!contentType) throw new AppError('El tipo de contenido no existe.', 'CONTENT_TYPE_NOT_FOUND', 404);
    const tag = await service.create(input);
    return Response.json({ tag }, { status: 201 });
  } catch (error) { return apiErrorResponse(error); }
};

export const PUT: APIRoute = async ({ request, url }) => {
  try {
    const { service } = await requireTagManager(request);
    const rawId = url.searchParams.get('id');
    const id = Number(rawId);
    if (!rawId || !Number.isSafeInteger(id) || id < 1) return apiValidationResponse('Se requiere un id de etiqueta válido.');
    const input = validateTagInput(await readJson(request));
    const tag = await service.update(id, input);
    if (!tag) throw new AppError('Etiqueta no encontrada.', 'TAG_NOT_FOUND', 404);
    return Response.json({ tag });
  } catch (error) { return apiErrorResponse(error); }
};

export const DELETE: APIRoute = async ({ request, url }) => {
  try {
    const { service } = await requireTagManager(request);
    const rawId = url.searchParams.get('id');
    const id = Number(rawId);
    if (!rawId || !Number.isSafeInteger(id) || id < 1) return apiValidationResponse('Se requiere un id de etiqueta válido.');
    await service.delete(id);
    return Response.json({ ok: true });
  } catch (error) { return apiErrorResponse(error); }
};
