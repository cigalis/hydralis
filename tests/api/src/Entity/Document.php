<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * A file uploaded straight to S3 with a URL from `POST /uploads/presign`, then registered by its key.
 */
#[ORM\Entity]
#[ApiResource(operations: [new Get(), new GetCollection(), new Post()])]
class Document
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    public ?int $id = null;

    #[ORM\Column(name: 'object_key')]
    #[Assert\NotBlank]
    public string $key = '';

    #[ORM\Column]
    #[Assert\NotBlank]
    public string $filename = '';
}
