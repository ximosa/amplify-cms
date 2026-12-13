import { S3Client } from '@aws-sdk/client-s3';
import { AppError } from '../../core/errors';

let client: S3Client | undefined;

/**
 * En desarrollo Astro carga `.env` en `import.meta.env` (no en `process.env`).
 * En Amplify, las variables llegan como `process.env` en tiempo de ejecución.
 */
function readEnv(name: string): string | undefined {
	const runtime = process.env[name];
	if (runtime) return runtime;
	const fromVite = (import.meta.env as Record<string, unknown>)[name];
	return typeof fromVite === 'string' && fromVite.length > 0 ? fromVite : undefined;
}

/**
 * Bucket configurado por la integración S3 de Amplify Gen 3
 * (`aws amplifygen3 integration connect s3 ...` inyecta BUCKET_NAME/BUCKET_REGION).
 */
export function getBucketName(): string {
	const bucket = readEnv('BUCKET_NAME');
	if (!bucket) {
		throw new AppError(
			'El almacenamiento de imágenes no está configurado: falta BUCKET_NAME. Conecta la integración S3 (`aws amplifygen3 integration connect s3 --name media --id <bucket> --env <entorno>`) o define BUCKET_NAME para el desarrollo local.',
			'MEDIA_STORAGE_NOT_CONFIGURED',
			503,
		);
	}
	return bucket;
}

export function getBucketRegion(): string {
	return readEnv('BUCKET_REGION') ?? readEnv('AWS_REGION') ?? 'us-east-1';
}

/** Indica si hay un bucket configurado, sin exponer nombres ni credenciales. */
export function isStorageConfigured(): boolean {
	return Boolean(readEnv('BUCKET_NAME'));
}

/**
 * S3Client con la cadena de credenciales por defecto (rol de la app en Amplify o
 * credenciales locales). `S3_ENDPOINT` permite usar un S3 compatible en local
 * (por ejemplo LocalStack) sin cambiar el código de producción.
 */
export function getS3Client(): S3Client {
	if (client) return client;

	const endpoint = readEnv('S3_ENDPOINT');
	const accessKeyId = readEnv('S3_ACCESS_KEY_ID');
	const secretAccessKey = readEnv('S3_SECRET_ACCESS_KEY');
	const sessionToken = readEnv('S3_SESSION_TOKEN');

	client = new S3Client({
		region: getBucketRegion(),
		...(endpoint
			? { endpoint, forcePathStyle: readEnv('S3_FORCE_PATH_STYLE') !== 'false' }
			: {}),
		...(accessKeyId && secretAccessKey
			? { credentials: { accessKeyId, secretAccessKey, ...(sessionToken ? { sessionToken } : {}) } }
			: {}),
	});
	return client;
}

/**
 * Traduce los fallos del SDK de S3 a errores con un mensaje accionable. Sin esto,
 * la API respondería 500 con el mensaje genérico y sería imposible saber si falta
 * el bucket, las credenciales o la red.
 */
export function normalizeStorageError(error: unknown): AppError {
	if (error instanceof AppError) return error;

	const candidate = error as {
		name?: string;
		message?: string;
		$metadata?: { httpStatusCode?: number };
	} | null;
	const name = candidate?.name ?? '';
	const details = candidate?.message ?? '';
	const status = candidate?.$metadata?.httpStatusCode;

	if (/credential/i.test(name) || /credential/i.test(details) || /security token/i.test(details)) {
		return new AppError(
			'No hay credenciales de AWS disponibles para acceder al almacenamiento. Configura tus credenciales o conecta la integración S3.',
			'MEDIA_CREDENTIALS_MISSING',
			503,
			{ cause: error },
		);
	}
	if (name === 'NoSuchBucket' || /bucket.*(not found|does not exist)/i.test(details)) {
		return new AppError(
			'El bucket configurado no existe o no es accesible. Revisa BUCKET_NAME y la integración S3.',
			'MEDIA_BUCKET_NOT_FOUND',
			503,
			{ cause: error },
		);
	}
	if (status === 403 || name === 'AccessDenied') {
		return new AppError(
			'El almacenamiento rechazó la operación. Revisa los permisos del rol de la app sobre el bucket.',
			'MEDIA_STORAGE_FORBIDDEN',
			503,
			{ cause: error },
		);
	}
	if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|socket hang up|network/i.test(details)) {
		return new AppError(
			'No se pudo conectar con el almacenamiento. Revisa S3_ENDPOINT y que el servicio esté en marcha.',
			'MEDIA_STORAGE_UNREACHABLE',
			503,
			{ cause: error },
		);
	}
	return new AppError(
		'No se pudo guardar la imagen en el almacenamiento. Revisa la configuración de S3.',
		'MEDIA_STORAGE_ERROR',
		502,
		{ cause: error },
	);
}
