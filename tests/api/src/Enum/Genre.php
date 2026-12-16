<?php

namespace App\Enum;

enum Genre: string
{
    case Fantasy = 'fantasy';
    case ScienceFiction = 'science-fiction';
    case Mystery = 'mystery';
    case Romance = 'romance';
    case NonFiction = 'non-fiction';
}
