FROM composer:2.11 AS vendor
WORKDIR /app
COPY composer.json composer.lock symfony.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --no-interaction --prefer-dist
COPY . .
RUN composer dump-autoload --no-dev --classmap-authoritative

FROM php:8.5-cli
WORKDIR /app
ENV APP_ENV=prod APP_DEBUG=0 PHP_CLI_SERVER_WORKERS=4
COPY --from=vendor /app /app
RUN php bin/console cache:warmup && php bin/console assets:install public
EXPOSE 8080
HEALTHCHECK --interval=2s --timeout=5s --retries=30 \
    CMD php -r 'exit(@file_get_contents("http://127.0.0.1:8080/docs.jsonld") === false ? 1 : 0);'
CMD ["sh", "-c", "php bin/console app:seed && exec php -S 0.0.0.0:8080 -t public public/router.php"]
