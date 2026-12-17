# Changelog

## [0.1.1](https://github.com/cigalis/hydralis/compare/v0.1.0...v0.1.1) (2026-12-17)


### Documentation

* add the brand identity, seo and custom domain to the documentation ([#31](https://github.com/cigalis/hydralis/issues/31)) ([babdef0](https://github.com/cigalis/hydralis/commit/babdef0c45bfce610568a2fb02a3f2b97569eeb0))
* expand the landing page with examples and integrations ([#33](https://github.com/cigalis/hydralis/issues/33)) ([f1c146e](https://github.com/cigalis/hydralis/commit/f1c146e288d344bdf2e286a1ad9ac4353137e13f))

## 0.1.0 (2026-12-17)


### ⚠ BREAKING CHANGES

* hide resource methods the api does not expose ([#24](https://github.com/cigalis/hydralis/issues/24))

### Features

* **adapters:** add axios, ky and ofetch transports ([#13](https://github.com/cigalis/hydralis/issues/13)) ([185a8f4](https://github.com/cigalis/hydralis/commit/185a8f4f8cdd809bdf10886cee4fbe3192aef8ce))
* **codegen:** add the hydralis generate CLI ([#16](https://github.com/cigalis/hydralis/issues/16)) ([636dc34](https://github.com/cigalis/hydralis/commit/636dc3447cb76fda716d929a10655564df394dc3))
* **core:** add JSON-LD types and the resource contract ([#5](https://github.com/cigalis/hydralis/issues/5)) ([4ef0bc2](https://github.com/cigalis/hydralis/commit/4ef0bc2d43d728923767841db37fdeeb40e1d6fb))
* **core:** add pagination ([#11](https://github.com/cigalis/hydralis/issues/11)) ([b576ef2](https://github.com/cigalis/hydralis/commit/b576ef250cf9ad0e45aa1cc244a19d7ae80ae1c8))
* **core:** add resource CRUD ([#10](https://github.com/cigalis/hydralis/issues/10)) ([0b1464b](https://github.com/cigalis/hydralis/commit/0b1464bdfad7d7729cd3b35343865963408e69e3))
* **core:** add the client, the fetch transport and interceptors ([#8](https://github.com/cigalis/hydralis/issues/8)) ([994708f](https://github.com/cigalis/hydralis/commit/994708f43097cbd4bbcb73c4b40550d869adf42c))
* **core:** add the typed query builder ([#12](https://github.com/cigalis/hydralis/issues/12)) ([f9f0162](https://github.com/cigalis/hydralis/commit/f9f016281c87bb7309cd9a21263486e21b751e2c))
* **core:** add typed errors ([#6](https://github.com/cigalis/hydralis/issues/6)) ([0cb61e1](https://github.com/cigalis/hydralis/commit/0cb61e1a3e1dfa73bc5704115fe6d84f4f87b60f))
* hide resource methods the api does not expose ([#24](https://github.com/cigalis/hydralis/issues/24)) ([53d663f](https://github.com/cigalis/hydralis/commit/53d663fe6f0e62ec38e61d040003f90f969cf38e))
* **resource:** report upload progress from create() ([#27](https://github.com/cigalis/hydralis/issues/27)) ([526ec63](https://github.com/cigalis/hydralis/commit/526ec632ad0f97fa5697ce5ae6d6a73e1a96bd06))
* **tanstack:** add TanStack Query options for resources ([#17](https://github.com/cigalis/hydralis/issues/17)) ([6f523d9](https://github.com/cigalis/hydralis/commit/6f523d9e766bf0e155040272dda80e3d526ed864))
* **testing:** add the testing entry point with Hydra payload builders ([#20](https://github.com/cigalis/hydralis/issues/20)) ([fba0376](https://github.com/cigalis/hydralis/commit/fba03768e2870079222a03d6f94c45f0eb9560ce))
* **upload:** add multipart and presigned uploads ([#19](https://github.com/cigalis/hydralis/issues/19)) ([2576672](https://github.com/cigalis/hydralis/commit/2576672ab25d267cfb1231778578d746ae66ebed))
* **validation:** validate payloads with Standard Schema ([#18](https://github.com/cigalis/hydralis/issues/18)) ([3731cba](https://github.com/cigalis/hydralis/commit/3731cbaaace51a2fd6beef320cedaee679bad0ca))


### Bug Fixes

* address audit findings in client, pagination and uploads ([#23](https://github.com/cigalis/hydralis/issues/23)) ([6adfed7](https://github.com/cigalis/hydralis/commit/6adfed7036a389545c62be3dd8fb5922ed3312c1))
* **client:** send string request bodies as is ([#25](https://github.com/cigalis/hydralis/issues/25)) ([3b902cc](https://github.com/cigalis/hydralis/commit/3b902ccaf895ab06cf25f167e8184deb2623ca99))
* **core:** address the core review findings ([#14](https://github.com/cigalis/hydralis/issues/14)) ([e7be5a2](https://github.com/cigalis/hydralis/commit/e7be5a2694cc026157a1cd2b64a7b7375d7dfa9f))


### Documentation

* `docs/guide/codegen.md`. ([636dc34](https://github.com/cigalis/hydralis/commit/636dc3447cb76fda716d929a10655564df394dc3))
* add an agent skill installable with npx skills add ([#26](https://github.com/cigalis/hydralis/issues/26)) ([53d648a](https://github.com/cigalis/hydralis/commit/53d648aa423144bdff48bc0edb1f97ebc6557e69))
* add the VitePress documentation site ([#3](https://github.com/cigalis/hydralis/issues/3)) ([b4ff7fa](https://github.com/cigalis/hydralis/commit/b4ff7fac0a283208cfee9cb4c7de08b47e24e26c))
* document review fixes and observed API Platform 5 behaviour ([#15](https://github.com/cigalis/hydralis/issues/15)) ([9f70a35](https://github.com/cigalis/hydralis/commit/9f70a3568126c5abfd0e3c276b16192f8cfdca02))
* document the agent skill in getting started ([#28](https://github.com/cigalis/hydralis/issues/28)) ([6e99535](https://github.com/cigalis/hydralis/commit/6e99535239147879d95555368a40c90e5acd7f11))
* replace the wip notice with a first example ([#29](https://github.com/cigalis/hydralis/issues/29)) ([4749d04](https://github.com/cigalis/hydralis/commit/4749d04e6812c735fb139e78320a898da95be43f))
