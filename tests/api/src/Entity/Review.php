<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\ComparisonFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Doctrine\Orm\Filter\SortFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Cursor-paginated resource: the `view` links use `id[lt]` / `id[gt]`.
 */
#[ORM\Entity]
#[ApiResource(
    operations: [
        new GetCollection(
            parameters: [
                // API Platform needs a range filter and a sort on every cursor field.
                'id' => new QueryParameter(filter: new ComparisonFilter(new ExactFilter()), property: 'id'),
                'order[:property]' => new QueryParameter(filter: new SortFilter(), properties: ['id']),
            ],
        ),
        new Get(),
        new Post(),
    ],
    order: ['id' => 'DESC'],
    paginationItemsPerPage: 10,
    paginationPartial: true,
    paginationViaCursor: [['field' => 'id', 'direction' => 'DESC']],
)]
class Review
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    public ?int $id = null;

    #[ORM\Column]
    #[Assert\Range(min: 1, max: 5)]
    public int $rating = 5;

    #[ORM\Column(type: 'text')]
    public string $body = '';

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    #[Assert\NotNull]
    public ?Book $book = null;
}
