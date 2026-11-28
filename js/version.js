// Play Stories – app version and cache versioning.
// Every asset address gets "?v=<version>" so iPhone Safari loads new artwork, audio and data after
// an update instead of an old cached copy. tools/bump_version.py changes the number everywhere
// (this file, module imports, index.html) in one go.
export const APP_VERSION = "0.9.0";

/** Add the cache version to a relative asset address (absolute, data: and blob: addresses unchanged). */
export const ver = url => !url || /^(data:|blob:|https?:|#)/.test(url) || /[?&]v=/.test(url)
  ? url : `${url}${url.includes("?") ? "&" : "?"}v=${APP_VERSION}`;
