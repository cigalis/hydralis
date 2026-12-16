<?php

namespace App\Command;

use App\Entity\Author;
use App\Entity\Book;
use App\Entity\Review;
use App\Enum\Genre;
use AsyncAws\S3\S3Client;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Tools\SchemaTool;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Recreates the database with a deterministic data set and makes sure the upload bucket exists.
 */
#[AsCommand('app:seed')]
final class SeedCommand
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        #[Autowire(service: 'app.s3.internal')] private readonly S3Client $s3,
        #[Autowire(env: 'S3_BUCKET')] private readonly string $bucket,
    ) {
    }

    public function __invoke(): int
    {
        $schemaTool = new SchemaTool($this->em);
        $metadata = $this->em->getMetadataFactory()->getAllMetadata();
        $schemaTool->dropSchema($metadata);
        $schemaTool->createSchema($metadata);

        $authors = [];
        foreach (['Ursula K. Le Guin', 'Isaac Asimov', 'Agatha Christie', 'Jane Austen', 'Carl Sagan'] as $name) {
            $author = new Author();
            $author->name = $name;
            $this->em->persist($author);
            $authors[] = $author;
        }

        // 45 books: two pages at the default page size of 30.
        $genres = Genre::cases();
        $books = [];
        for ($i = 1; $i <= 45; ++$i) {
            $book = new Book();
            $book->title = \sprintf('Book %02d', $i);
            $book->isbn = 0 === $i % 3 ? null : \sprintf('978-0-00-%06d-0', $i);
            $book->publishedAt = new \DateTimeImmutable(\sprintf('2000-01-01T00:00:00+00:00 +%d months', $i - 1));
            $book->genre = $genres[$i % \count($genres)];
            $book->price = $i * 1.5;
            $book->author = $authors[$i % \count($authors)];
            $this->em->persist($book);
            $books[] = $book;
        }

        // 25 reviews: three cursor pages of 10.
        for ($i = 1; $i <= 25; ++$i) {
            $review = new Review();
            $review->rating = 1 + $i % 5;
            $review->body = \sprintf('Review %02d', $i);
            $review->book = $books[$i % \count($books)];
            $this->em->persist($review);
        }

        $this->em->flush();

        if (!$this->s3->bucketExists(['Bucket' => $this->bucket])->isSuccess()) {
            $this->s3->createBucket(['Bucket' => $this->bucket]);
        }

        return 0;
    }
}
