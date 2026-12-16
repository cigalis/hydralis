<?php

namespace App\Serializer;

use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\Serializer\Encoder\DecoderInterface;

/**
 * API Platform ships no multipart decoder: expose form fields and uploaded files as the decoded body.
 */
final class MultipartDecoder implements DecoderInterface
{
    public function __construct(private readonly RequestStack $requestStack)
    {
    }

    public function decode(string $data, string $format, array $context = []): ?array
    {
        $request = $this->requestStack->getCurrentRequest();

        return null === $request ? null : $request->request->all() + $request->files->all();
    }

    public function supportsDecoding(string $format): bool
    {
        return 'multipart' === $format;
    }
}
