import { S3Client } from '@aws-sdk/client-s3';

let client: S3Client | undefined;

/**
 * Bucket configurado por la integración S3 de Amplify Gen 3
 * (`aws amplifygen3 integration connect s3 ...` inyecta BUCKET_NAME/BUCKET_REGION).
 */
export function getBucketName(): string {
	const bucket = process.env.BUCKET_NAME;
	if (!bucket) {
		throw new Error('Falta BUCKET_NAME. Conecta la integración S3 antes de desplegar.');
	}
	return bucket;
}

export function getBucketRegion(): string {
	return process.env.BUCKET_REGION ?? process.env.AWS_REGION ?? 'us-east-1';
}

export function getS3Client(): S3Client {
	// El rol IAM de la app (o las credenciales locales) se resuelven con la cadena
	// de credenciales por defecto; no se guardan claves en el código.
	client ??= new S3Client({ region: getBucketRegion() });
	return client;
}
