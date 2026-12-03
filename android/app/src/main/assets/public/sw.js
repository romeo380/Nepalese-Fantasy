/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "52b6b8ec3e04fe24a4373063eae5d15e"
  }, {
    "url": "pwa-512x512.png",
    "revision": "e4908599297b7b421ab27c0dc9637ba6"
  }, {
    "url": "pwa-192x192.png",
    "revision": "188f72f4d397bce9bfb86e61f2998d57"
  }, {
    "url": "index.html",
    "revision": "14291d00502b2947aa5b7e7721b7314e"
  }, {
    "url": "icon.svg",
    "revision": "63b593898877f683872962b7f945b2a0"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "aa45d1d45c8a84ae487bfb3c6ef798c9"
  }, {
    "url": "src/assets/animations/warriorAtlas.json",
    "revision": "f21521f7669f9a2933edc941518db453"
  }, {
    "url": "assets/index-Br9jzzwR.js",
    "revision": null
  }, {
    "url": "assets/index-1ktGxz4H.css",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0ea7ab4d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/WhatsApp_Image_2026-12-03_at_1.11.29_PM_2dd60a06.jpeg",
    "revision": null
  }, {
    "url": "assets/aistudio/Ruined_Desert_Factory_Battlefield_e290366c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Heroic_Warrior_Animation_Atlas_8d472006.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Armored_Boy_Warrior_Animation_Sprite_Sheet_bedc3115.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "aa45d1d45c8a84ae487bfb3c6ef798c9"
  }, {
    "url": "icon.svg",
    "revision": "63b593898877f683872962b7f945b2a0"
  }, {
    "url": "pwa-192x192.png",
    "revision": "188f72f4d397bce9bfb86e61f2998d57"
  }, {
    "url": "pwa-512x512.png",
    "revision": "e4908599297b7b421ab27c0dc9637ba6"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "52b6b8ec3e04fe24a4373063eae5d15e"
  }, {
    "url": "manifest.webmanifest",
    "revision": "a0d8bbf0607dcffa64415408e39a7eb5"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/downloads\//, /\.apk$/i]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
