<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\ComparisonFilter;
use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExistsFilter;
use ApiPlatform\Doctrine\Orm\Filter\PartialSearchFilter;
use ApiPlatform\Doctrine\Orm\Filter\SortFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\Put;
use ApiPlatform\Metadata\QueryParameter;
use App\Enum\Genre;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity]
#[ApiResource(
    operations: [
        new GetCollection(
            normalizationContext: ['groups' => ['book:list']],
            parameters: [
                'title' => new QueryParameter(filter: new PartialSearchFilter(), property: 'title'),
                'genre' => new QueryParameter(filter: new ExactFilter(), property: 'genre'),
                'order[:property]' => new QueryParameter(filter: new SortFilter(), properties: ['title', 'publishedAt']),
                'price' => new QueryParameter(filter: new ComparisonFilter(new ExactFilter()), property: 'price'),
                'publishedAt' => new QueryParameter(filter: new DateFilter(), property: 'publishedAt'),
                'exists[:property]' => new QueryParameter(filter: new ExistsFilter(), properties: ['isbn']),
                'author.name' => new QueryParameter(filter: new PartialSearchFilter(), property: 'author.name'),
            ],
        ),
        new Get(),
        new Post(),
        new Put(),
        new Patch(),
        new Delete(),
    ],
    normalizationContext: ['groups' => ['book:read']],
    denormalizationContext: ['groups' => ['book:write']],
    order: ['id' => 'ASC'],
    paginationClientEnabled: true,
    paginationClientItemsPerPage: true,
    paginationClientPartial: true,
)]
class Book
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    #[Groups(['book:list', 'book:read'])]
    public ?int $id = null;

    #[ORM\Column]
    #[Assert\NotBlank]
    #[Groups(['book:list', 'book:read', 'book:write'])]
    public string $title = '';

    #[ORM\Column(nullable: true)]
    #[Groups(['book:list', 'book:read', 'book:write'])]
    public ?string $isbn = null;

    #[ORM\Column]
    #[Assert\NotNull]
    #[Groups(['book:list', 'book:read', 'book:write'])]
    public ?\DateTimeImmutable $publishedAt = null;

    #[ORM\Column(enumType: Genre::class)]
    #[Assert\NotNull]
    #[Assert\Choice(callback: [Genre::class, 'cases'])]
    #[Groups(['book:list', 'book:read', 'book:write'])]
    public ?Genre $genre = null;

    #[ORM\Column]
    #[Assert\NotNull]
    #[Assert\PositiveOrZero]
    #[Groups(['book:list', 'book:read', 'book:write'])]
    public ?float $price = null;

    #[ORM\ManyToOne(inversedBy: 'books')]
    #[ORM\JoinColumn(nullable: false)]
    #[Assert\NotNull]
    #[Groups(['book:list', 'book:read', 'book:write'])]
    public ?Author $author = null;
}
