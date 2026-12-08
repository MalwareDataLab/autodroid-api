# Changelog

## [0.12.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.11.0...v0.12.0) (2026-12-08)


### Features

* **processing:** wait for a run to finish and dispatch as soon as a slot frees ([f419d42](https://github.com/MalwareDataLab/autodroid-api/commit/f419d42c28fb8602900347a37832b346faa28cd1))

## [0.11.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.10.0...v0.11.0) (2026-12-04)


### Features

* **processor:** add boolean list parameters and comma-joined lists ([bda4b4d](https://github.com/MalwareDataLab/autodroid-api/commit/bda4b4d028c882308715bff12bb13ce96c60f9f3))

## [0.10.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.9.3...v0.10.0) (2026-12-04)


### Features

* **processor:** add typed parameters and guard worker processing ([b35b57e](https://github.com/MalwareDataLab/autodroid-api/commit/b35b57ede5e21948980e64f11d528d1c8232d93f))


### Bug Fixes

* **deps:** pin type-graphql to 2.0.0-rc.2 ([15ab848](https://github.com/MalwareDataLab/autodroid-api/commit/15ab848de32cbae017c395547a7f823d714775c6))
* **saml:** compare token expiry in milliseconds ([04964b3](https://github.com/MalwareDataLab/autodroid-api/commit/04964b3492b11650fc6893ed75207d0542ebbe72))

## [0.9.3](https://github.com/MalwareDataLab/autodroid-api/compare/v0.9.2...v0.9.3) (2026-11-04)


### Bug Fixes

* email sequence on saml metadata ([9892fbd](https://github.com/MalwareDataLab/autodroid-api/commit/9892fbdda38d9de5605c9ed9216e679cfa76d3e6))

## [0.9.2](https://github.com/MalwareDataLab/autodroid-api/compare/v0.9.1...v0.9.2) (2026-10-24)


### Bug Fixes

* dispatch pending processings every minute and never failed ones ([ca57c8c](https://github.com/MalwareDataLab/autodroid-api/commit/ca57c8c633941525656e99468ea2338ff1b1a4a0))

## [0.9.1](https://github.com/MalwareDataLab/autodroid-api/compare/v0.9.0...v0.9.1) (2026-10-23)


### Bug Fixes

* **email:** build footer links from FRONTEND_URL ([5b2e361](https://github.com/MalwareDataLab/autodroid-api/commit/5b2e36135442acfca31bc80216bf4e8beddc3f28))
* make worker registration tokens and mcp consent single-use ([ac2c8a6](https://github.com/MalwareDataLab/autodroid-api/commit/ac2c8a60cc00160375606e5721abe9576365b19b))

## [0.9.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.8.5...v0.9.0) (2026-10-16)


### Features

* add mcp ([cb474da](https://github.com/MalwareDataLab/autodroid-api/commit/cb474da5fbf332924e78dda53bc3d4cfd5649485))
* wip test cli mcp ([f87b905](https://github.com/MalwareDataLab/autodroid-api/commit/f87b90528aaba200b9a5f9149764756029b11586))
* wip test cli mcp ([7320312](https://github.com/MalwareDataLab/autodroid-api/commit/73203125ad094ac51c5a17784f78b16c1bde2c9f))


### Bug Fixes

* **api:** clear lint and tsc errors, fix pre-commit hook tsconfig resolution ([faf0737](https://github.com/MalwareDataLab/autodroid-api/commit/faf073737df927ba219b1c014688cc96c54f7728))

## [0.8.5](https://github.com/MalwareDataLab/autodroid-api/compare/v0.8.4...v0.8.5) (2026-02-23)


### Bug Fixes

* update processing argument parser to not inject default params ([ceaee67](https://github.com/MalwareDataLab/autodroid-api/commit/ceaee67be22a784fa434e82bcc0fc960d0a12d8e))

## [0.8.4](https://github.com/MalwareDataLab/autodroid-api/compare/v0.8.3...v0.8.4) (2026-02-20)


### Bug Fixes

* allow success without metrics file ([83fc21e](https://github.com/MalwareDataLab/autodroid-api/commit/83fc21eecddb69cbe59afd232515dc34831a358b))
* allow success without metrics file ([92ca4af](https://github.com/MalwareDataLab/autodroid-api/commit/92ca4afde529fa1f3e106a7fd174eb295765be35))

## [0.8.3](https://github.com/MalwareDataLab/autodroid-api/compare/v0.8.2...v0.8.3) (2025-08-08)


### Bug Fixes

* saml attribute map ([066c22f](https://github.com/MalwareDataLab/autodroid-api/commit/066c22ffc8b7af17611adc95239b12816b646ed4))

## [0.8.2](https://github.com/MalwareDataLab/autodroid-api/compare/v0.8.1...v0.8.2) (2025-08-08)


### Bug Fixes

* saml user attribute ([c011102](https://github.com/MalwareDataLab/autodroid-api/commit/c011102a404b1baaac92e69b201f660bf022e460))

## [0.8.1](https://github.com/MalwareDataLab/autodroid-api/compare/v0.8.0...v0.8.1) (2025-08-08)


### Bug Fixes

* federation metadata url variable ([fa5b8c0](https://github.com/MalwareDataLab/autodroid-api/commit/fa5b8c01d69409aac8cf541ea4d995e1ad18115d))

## [0.8.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.14...v0.8.0) (2025-08-07)


### Features

* migrate to cafe federation ([bb43a12](https://github.com/MalwareDataLab/autodroid-api/commit/bb43a1260d98cca3165cd24efa7959197ca86bec))

## [0.7.14](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.13...v0.7.14) (2025-07-31)


### Bug Fixes

* change session store ([9565ecc](https://github.com/MalwareDataLab/autodroid-api/commit/9565ecc1735b1f74d5f2df4ca08d3c0c5eb9c5fe))

## [0.7.13](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.12...v0.7.13) (2025-07-31)


### Bug Fixes

* express saml session cookie ([9ba637f](https://github.com/MalwareDataLab/autodroid-api/commit/9ba637f73186c308e1b66c807670758a109ed08e))

## [0.7.12](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.11...v0.7.12) (2025-07-31)


### Bug Fixes

* saml assert ([c1e14d2](https://github.com/MalwareDataLab/autodroid-api/commit/c1e14d22ed841e2f0f61ce5a2efaac3311bcca5b))

## [0.7.11](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.10...v0.7.11) (2025-07-30)


### Bug Fixes

* cors settings ([428f4be](https://github.com/MalwareDataLab/autodroid-api/commit/428f4beb3598c49037b4bf18376aafac705d4ffa))

## [0.7.10](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.9...v0.7.10) (2025-07-30)


### Bug Fixes

* saml settings ([0603fa6](https://github.com/MalwareDataLab/autodroid-api/commit/0603fa63e9a72916bc24486cce3a0ac77318a4fb))

## [0.7.9](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.8...v0.7.9) (2025-07-30)


### Bug Fixes

* remove same site setting from saml cookie ([702c46e](https://github.com/MalwareDataLab/autodroid-api/commit/702c46ebfeb0cbae214d558614f07263c99eab16))

## [0.7.8](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.7...v0.7.8) (2025-07-30)


### Bug Fixes

* cookie session ([790ef4c](https://github.com/MalwareDataLab/autodroid-api/commit/790ef4c432c37fb638d4c6b9c4f8496ff218f366))

## [0.7.7](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.6...v0.7.7) (2025-07-30)


### Bug Fixes

* saml cookie session ([eaeb815](https://github.com/MalwareDataLab/autodroid-api/commit/eaeb8155b2523817c3b80ddbefad3b0a01e39b90))

## [0.7.6](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.5...v0.7.6) (2025-07-30)


### Bug Fixes

* move from memory session to cookie session ([e88d804](https://github.com/MalwareDataLab/autodroid-api/commit/e88d8044ad90b7e5dc91efe9430680884d85a4b7))

## [0.7.5](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.4...v0.7.5) (2025-07-29)


### Bug Fixes

* saml session ([449210a](https://github.com/MalwareDataLab/autodroid-api/commit/449210a945404d6bb3484a345dd1e514992d0cf1))

## [0.7.4](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.3...v0.7.4) (2025-07-16)


### Bug Fixes

* disable saml session ([98a4500](https://github.com/MalwareDataLab/autodroid-api/commit/98a45004d7186ef5b5d0ae60549fc74def706fe9))

## [0.7.3](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.2...v0.7.3) (2025-07-16)


### Bug Fixes

* saml idp lookup ([a10174a](https://github.com/MalwareDataLab/autodroid-api/commit/a10174aa49bf525a4fdc1f276e576188569a2346))

## [0.7.2](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.1...v0.7.2) (2025-07-16)


### Bug Fixes

* saml discovery metadata ([27df0ef](https://github.com/MalwareDataLab/autodroid-api/commit/27df0ef1642e852a1883a42167744aa3cee5045e))

## [0.7.1](https://github.com/MalwareDataLab/autodroid-api/compare/v0.7.0...v0.7.1) (2025-07-16)


### Bug Fixes

* saml metadata ([81d06bc](https://github.com/MalwareDataLab/autodroid-api/commit/81d06bca2edeeca05e10967ea20194ffb5b942d1))

## [0.7.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.6.4...v0.7.0) (2025-07-15)


### Features

* add rnp cafe saml integration ([5fe044b](https://github.com/MalwareDataLab/autodroid-api/commit/5fe044be1dfe0fa76ed746a6697a15eae9fd9e79))

## [0.6.4](https://github.com/MalwareDataLab/autodroid-api/compare/v0.6.3...v0.6.4) (2025-04-05)


### Bug Fixes

* better file instance lookup ([7066abb](https://github.com/MalwareDataLab/autodroid-api/commit/7066abba416d48964df015508560ec3fd4e7920d))

## [0.6.3](https://github.com/MalwareDataLab/autodroid-api/compare/v0.6.2...v0.6.3) (2025-03-31)


### Bug Fixes

* idle worker cleanup on dispatch job ([4723997](https://github.com/MalwareDataLab/autodroid-api/commit/47239972ee2e7e293718620c92536583e0c21038))

## [0.6.2](https://github.com/MalwareDataLab/autodroid-api/compare/v0.6.1...v0.6.2) (2025-03-24)


### Bug Fixes

* update script ([9574788](https://github.com/MalwareDataLab/autodroid-api/commit/957478876bb78e4f0e09d76490297b3d65669132))

## [0.6.1](https://github.com/MalwareDataLab/autodroid-api/compare/v0.6.0...v0.6.1) (2025-03-15)


### Bug Fixes

* processing relation cascade ([e1ccb0b](https://github.com/MalwareDataLab/autodroid-api/commit/e1ccb0bac7d816af8611d16b8d48f46ce69ad6d4))

## [0.6.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.5.1...v0.6.0) (2025-03-14)


### Features

* add worker name ([dfe137d](https://github.com/MalwareDataLab/autodroid-api/commit/dfe137d229c9a2ca79f3b45a6abe1e2dd98708be))
* processing parallel round robin ([c118a60](https://github.com/MalwareDataLab/autodroid-api/commit/c118a60ba78f49776b751f36a0dca6ac00c7f41a))

## [0.5.1](https://github.com/MalwareDataLab/autodroid-api/compare/v0.5.0...v0.5.1) (2025-03-13)


### Bug Fixes

* worker acquisition lock ([d3d7dbf](https://github.com/MalwareDataLab/autodroid-api/commit/d3d7dbffe76c9f3e4b3068e91ae272741ab03d2a))

## [0.5.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.4.2...v0.5.0) (2025-03-12)


### Features

* raise job acquisition lock interval ([b52a8ae](https://github.com/MalwareDataLab/autodroid-api/commit/b52a8aebb3c5c7be9b16a935c833c9139e18276b))

## [0.4.2](https://github.com/MalwareDataLab/autodroid-api/compare/v0.4.1...v0.4.2) (2025-03-12)


### Bug Fixes

* remove queue restrictions ([bf15831](https://github.com/MalwareDataLab/autodroid-api/commit/bf15831d397255d33be843d3f16c7f1d4a5249dd))
* remove queue restrictions ([507eba1](https://github.com/MalwareDataLab/autodroid-api/commit/507eba1eb8d899950d77be7a442fb11b17616e03))

## [0.4.1](https://github.com/MalwareDataLab/autodroid-api/compare/v0.4.0...v0.4.1) (2025-03-12)


### Bug Fixes

* raise rate limit ([ed5a36e](https://github.com/MalwareDataLab/autodroid-api/commit/ed5a36ef007e04a2b71bb1a13e1006a20f4e4c2a))

## [0.4.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.3.3...v0.4.0) (2025-03-11)


### Features

* add worker acquisition process ([a9823d0](https://github.com/MalwareDataLab/autodroid-api/commit/a9823d04996040e9c95bb1140f25c383dd1492ef))


### Bug Fixes

* remove debug from acquired error ([81a54e6](https://github.com/MalwareDataLab/autodroid-api/commit/81a54e638545256f84fbdb97ebb05b832e1e58db))

## [0.3.3](https://github.com/MalwareDataLab/autodroid-api/compare/v0.3.2...v0.3.3) (2025-02-28)


### Bug Fixes

* processing report email subject ([c146cfb](https://github.com/MalwareDataLab/autodroid-api/commit/c146cfbf4306037ee7dceaf043a88297b1527ef7))

## [0.3.2](https://github.com/MalwareDataLab/autodroid-api/compare/v0.3.1...v0.3.2) (2025-02-28)


### Bug Fixes

* avoid report loop ([1d5e60d](https://github.com/MalwareDataLab/autodroid-api/commit/1d5e60d4d433064224027b64aad2bcb42943f958))

## [0.3.1](https://github.com/MalwareDataLab/autodroid-api/compare/v0.3.0...v0.3.1) (2025-02-28)


### Bug Fixes

* worker workflow ([dd503b5](https://github.com/MalwareDataLab/autodroid-api/commit/dd503b565ea9abc9bdf52c13d7d1b741c8c55d91))

## [0.3.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.2.0...v0.3.0) (2025-02-28)


### Features

* add seq and user notifications enabled flag ([c5bbb65](https://github.com/MalwareDataLab/autodroid-api/commit/c5bbb654d3df2026b595b7f83f7277f3cad3e1b8))

## [0.2.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.1.0...v0.2.0) (2025-02-27)


### Features

* add processing estimated field resolver ([c986f79](https://github.com/MalwareDataLab/autodroid-api/commit/c986f79bda7d480c9f9e01a2bc9de58481ef6805))

## [0.1.0](https://github.com/MalwareDataLab/autodroid-api/compare/v0.0.1...v0.1.0) (2025-02-26)


### Features

* add processing estimated time calculation ([8eb3bf6](https://github.com/MalwareDataLab/autodroid-api/commit/8eb3bf6a1e2740360a04c53354e6acba1c3cda95))

## 0.0.1 (2025-02-21)


### Features

* add admin extra helpers ([55a7fbf](https://github.com/MalwareDataLab/autodroid-api/commit/55a7fbf3b6ac07f69f056f752dafcc5db878ce99))
* add admin processing and worker fields ([da6810f](https://github.com/MalwareDataLab/autodroid-api/commit/da6810f56919d82448934db8abc8e3419f5ce434))
* add datasets and google cloud storage ([d68043b](https://github.com/MalwareDataLab/autodroid-api/commit/d68043bffd4255b6512b6344246e222f6849be2f))
* add learning data ([1b5301d](https://github.com/MalwareDataLab/autodroid-api/commit/1b5301d4df8a6e3f9b00f4ffe0af8d154837048b))
* add logger and many fixes ([eae63bc](https://github.com/MalwareDataLab/autodroid-api/commit/eae63bc99a644dd1435fea4701ef7a0ddbb0cb99))
* add processing ([1cd833a](https://github.com/MalwareDataLab/autodroid-api/commit/1cd833a3b168c9e2d885b7da17c08858d49aa402))
* add processing archived at instead of deleting it ([c9107bd](https://github.com/MalwareDataLab/autodroid-api/commit/c9107bdd32297e0bce4e352458cd26940c9076ff))
* add processing results ([e125fe0](https://github.com/MalwareDataLab/autodroid-api/commit/e125fe0ac0cd909f096c5db3f3bba31bca9fc351))
* add processor ([02d882b](https://github.com/MalwareDataLab/autodroid-api/commit/02d882b7da4f29f5f73d00e8dd22d1359e4c406a))
* add test files, refactor and some fixes ([61e7034](https://github.com/MalwareDataLab/autodroid-api/commit/61e70347d2929d1b483b6252935379f6741cfdbf))
* add worker and worker registration token ([6e415af](https://github.com/MalwareDataLab/autodroid-api/commit/6e415afb97631a113c5c5c475a31f94c4ff95aaf))
* add worker http and ws routes ([60bb90f](https://github.com/MalwareDataLab/autodroid-api/commit/60bb90fdadc138ff723cd4c313fd791959d387d8))
* add worker http authentication ([42b24dd](https://github.com/MalwareDataLab/autodroid-api/commit/42b24ddd14569e0b29cc739c62ebee0dd23fc1bb))
* add worker missing field ([4ff88cc](https://github.com/MalwareDataLab/autodroid-api/commit/4ff88cc21cc0034a55ca8a774c0b72b5247bce9f))
* backend reboot ([57ee094](https://github.com/MalwareDataLab/autodroid-api/commit/57ee094c13bf4765c05e1b8fa3f23f5f3fbdde52))
* block actions on succeeded jobs ([5387135](https://github.com/MalwareDataLab/autodroid-api/commit/538713570bd2f29bea9b274cad9d150b400cdeb3))
* block failing succeeded jobs ([e2fd9b0](https://github.com/MalwareDataLab/autodroid-api/commit/e2fd9b0b524cc2136a273399c10cc8c48413b051))
* create image and shared folder ([47ba3bf](https://github.com/MalwareDataLab/autodroid-api/commit/47ba3bf78bcafa45856db522e4d7925dc8ff64c5))
* first commit ([9a2cd80](https://github.com/MalwareDataLab/autodroid-api/commit/9a2cd80f81943a85807d0c9fb57aea94110406d0))
* upgrade sentry ([0518259](https://github.com/MalwareDataLab/autodroid-api/commit/0518259e4c39961ec3053cdc8d2592b40cfeea91))


### Bug Fixes

* add cors on bucket ([d04edf1](https://github.com/MalwareDataLab/autodroid-api/commit/d04edf1442a64702cfecaddaaa8ed04c8ee5a8df))
* change worker refresh token decode ([f4f0bec](https://github.com/MalwareDataLab/autodroid-api/commit/f4f0bec3a1cab9efd02c958c1b37f0b2e1e9473d))
* dataset, processor and processing repository visibility ([66ef020](https://github.com/MalwareDataLab/autodroid-api/commit/66ef0200bc60caf13061a93a03512e1da02a2340))
* file public url renew flow ([e5c4894](https://github.com/MalwareDataLab/autodroid-api/commit/e5c4894fb92e168c896fd315868ec0071515ca43))
* file update ([19049a8](https://github.com/MalwareDataLab/autodroid-api/commit/19049a8ecb85e65467a7851623daca7acd9c8249))
* fix storage and websocket ([3550643](https://github.com/MalwareDataLab/autodroid-api/commit/3550643ebf8bd82cd797a5d04e0ff343c6b1c0f2))
* fixed processor ([04cb887](https://github.com/MalwareDataLab/autodroid-api/commit/04cb8876b28afe5ad2d3c6e90a564e906db99b30))
* google storage upload ([71410d7](https://github.com/MalwareDataLab/autodroid-api/commit/71410d703a966d9e86a5c12c3f8d681cbfdd3dc0))
* graceful shutdown logger fix ([b02ef9f](https://github.com/MalwareDataLab/autodroid-api/commit/b02ef9f8faa70246a54c05af8ebaa91f160447b2))
* graphql date params nullable settings ([4ca34e1](https://github.com/MalwareDataLab/autodroid-api/commit/4ca34e1d7b5d161b85d1bac321340b7a5ffcad10))
* graphql error handler and upgrade deps ([3db4ba7](https://github.com/MalwareDataLab/autodroid-api/commit/3db4ba7263320cd8978f74992be306d8b79206a2))
* image pull flow fix ([6081ead](https://github.com/MalwareDataLab/autodroid-api/commit/6081ead4309fdd8c9f12bdf0750af578c6dffbc0))
* import path and storage destination ([ecfe87b](https://github.com/MalwareDataLab/autodroid-api/commit/ecfe87bd626b4432b23ea95fe911eb1cc8bde109))
* many bug fixes ([011f502](https://github.com/MalwareDataLab/autodroid-api/commit/011f50277d87f70ae57bc13a68f2b34eb9114d30))
* multiple fixes ([82eacfb](https://github.com/MalwareDataLab/autodroid-api/commit/82eacfb7061153921234f84578db0d07432afe8f))
* multiple fixes ([3769f37](https://github.com/MalwareDataLab/autodroid-api/commit/3769f3744f1dae25ef940f065cf1db294c41917f))
* multiple fixes ([60dd808](https://github.com/MalwareDataLab/autodroid-api/commit/60dd8087487b9bc9acafaa82ad905f2dedda1e5f))
* processing attempts ([c145f08](https://github.com/MalwareDataLab/autodroid-api/commit/c145f0865549608d94a1c22f73ab318da244e063))
* processing filter ([4a39a7e](https://github.com/MalwareDataLab/autodroid-api/commit/4a39a7ebfde2ac50a89817c24103eae6d0dd45f6))
* processing fix ([ba2c3e4](https://github.com/MalwareDataLab/autodroid-api/commit/ba2c3e4a07a2c9e8956635edfb67a0fb5c7825f4))
* processing flow ([683217e](https://github.com/MalwareDataLab/autodroid-api/commit/683217ea1366a73f2de971960ca9e2bc8f13aa25))
* processing relation ([d1c71e5](https://github.com/MalwareDataLab/autodroid-api/commit/d1c71e540391eec3c6ede349944a36fe8d1ac014))
* processing routes ([099fd63](https://github.com/MalwareDataLab/autodroid-api/commit/099fd630c763922e90731194916cb5d1b1330069))
* processor args ([5c1cf48](https://github.com/MalwareDataLab/autodroid-api/commit/5c1cf4802c97896ecc614bacc6b71fe4fd633d23))
* processor, docker and docs ([55b3658](https://github.com/MalwareDataLab/autodroid-api/commit/55b3658922ee1adf41e027bca8708993b7969925))
* repository typo ([f7d626e](https://github.com/MalwareDataLab/autodroid-api/commit/f7d626e8ac86dfff896c8ff817955cfe8c8bd96f))
* script fix ([aebaed0](https://github.com/MalwareDataLab/autodroid-api/commit/aebaed018755a0f644bb12f20a641670aa2f8c68))
* script fix ([326ffb0](https://github.com/MalwareDataLab/autodroid-api/commit/326ffb0abece9fe7b195341dc8143b7557f0e649))
* script fix ([03b8b82](https://github.com/MalwareDataLab/autodroid-api/commit/03b8b82b379932af78e3b7ae790c71d023992d6f))
* script fix ([f1db2a2](https://github.com/MalwareDataLab/autodroid-api/commit/f1db2a2c2d1a6b4264b1e4ff0d09107bc85ba990))
* script fix ([73f4772](https://github.com/MalwareDataLab/autodroid-api/commit/73f47721b31d59d31f4a781509bc54547a5db272))
* tsconfig and docker ([81caa56](https://github.com/MalwareDataLab/autodroid-api/commit/81caa56eed9a9d3c9582750b3cfd8dd641510005))
* update google storage provider import line ([d5d9d89](https://github.com/MalwareDataLab/autodroid-api/commit/d5d9d894fa94b9739a40668e7ef627995a70ffe9))
* update processor index ([f97ee86](https://github.com/MalwareDataLab/autodroid-api/commit/f97ee86ef2386a9af82cef7354ababad9d43dffa))
* worker refresh token payload ([b22f299](https://github.com/MalwareDataLab/autodroid-api/commit/b22f2993303387f92f6efc88b391b0b8b0ab38a5))
