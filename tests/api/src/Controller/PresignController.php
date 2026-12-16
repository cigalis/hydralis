<?php

namespace App\Controller;

use AsyncAws\S3\Input\PutObjectRequest;
use AsyncAws\S3\S3Client;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Returns a presigned S3 PUT URL; the client uploads there, then creates a Document with the key.
 */
final class PresignController
{
    public function __construct(
        #[Autowire(service: 'app.s3.public')] private readonly S3Client $s3,
        #[Autowire(env: 'S3_BUCKET')] private readonly string $bucket,
    ) {
    }

    #[Route('/uploads/presign', methods: ['POST'])]
    public function __invoke(Request $request): JsonResponse
    {
        $body = json_decode($request->getContent(), true);
        $filename = $body['filename'] ?? null;
        $contentType = $body['contentType'] ?? null;
        if (!\is_string($filename) || '' === $filename || !\is_string($contentType) || '' === $contentType) {
            return new JsonResponse(['detail' => 'Both "filename" and "contentType" are required strings.'], 400);
        }

        $key = bin2hex(random_bytes(8)).'/'.basename($filename);
        $headers = ['Content-Type' => $contentType];
        $url = $this->s3->presign(
            new PutObjectRequest(['Bucket' => $this->bucket, 'Key' => $key, 'ContentType' => $contentType]),
            new \DateTimeImmutable('+15 minutes'),
        );

        return new JsonResponse(['url' => $url, 'method' => 'PUT', 'headers' => $headers, 'key' => $key]);
    }
}
