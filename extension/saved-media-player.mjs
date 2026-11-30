import {mediaPreviewLimit, readSavedMedia, savedMediaType} from '../src/explorer/saved-media.mjs';

const messages = {
 AUTH_REQUIRED: 'Reconnect in Remotes to play this file.',
 REAUTH_REQUIRED: 'Reconnect in Remotes to play this file.',
 TOKEN_EXPIRED: 'Reconnect in Remotes to play this file.',
 SCOPE_UNAUTHORIZED: 'This account is unavailable. Check the connection in Remotes.',
 HTTP_401: 'Reconnect in Remotes to play this file.',
 HTTP_403: 'The provider denied access to this file.',
 HTTP_404: 'This file is no longer available at its saved location.',
 HTTP_503: 'The provider is temporarily unavailable. Try again when the connection is restored.',
 RESULT_NOT_FOUND: 'This file is no longer available at its saved location.',
 RESULT_CHANGED: 'The file at this location has changed.',
 OBJECT_CHANGED: 'The file at this location has changed. Refresh the folder or choose another save.',
 OBJECT_IDENTITY_UNAVAILABLE: 'The provider did not return the identity needed to verify these bytes.',
 VERIFIED_RESULT_REQUIRED: 'The original saved file could not be verified.',
 MEDIA_EMPTY: 'This file is empty.',
 MEDIA_TYPE_UNSUPPORTED: 'Inline playback is unavailable for this file type.',
 PREVIEW_SIZE_LIMIT: `Inline playback supports files up to ${mediaPreviewLimit / 1024 / 1024} MiB. Use Download for the full file.`,
 RANGE_RESPONSE_INVALID: 'The provider returned an incomplete or invalid byte range.',
 RANGE_NOT_SUPPORTED: 'The provider did not return a usable byte range.',
 ENGINE_READ_TIMEOUT: 'The provider read timed out. Check your connection and try again.',
 RESULT_LOOKUP_FAILED: 'Could not locate the saved file. Check your connection and access in Remotes.',
 MEDIA_READ_TIMEOUT: 'Playback preparation timed out. Try again or use Download.'
};

const markup = `<section class="saved-media-player" data-saved-media>
 <p data-media-status role="status">Preparing playback…</p>
 <div data-media-surface></div>
 <button type="button" data-media-download disabled>Download</button>
</section>`;

export function createSavedMediaPlayer({dialog, closeDialog, api, report}) {
 let active;

 function reset() {
  const session = active;
  if (!session) return;
  active = undefined;
  session.controller.abort();
  session.release();
 }

 async function open({title, key, resolve, download}) {
  dialog(title, markup);
  const root = document.querySelector('[data-saved-media]');
  const status = root.querySelector('[data-media-status]');
  const button = root.querySelector('[data-media-download]');
  const controller = new AbortController();
  const deadline = AbortSignal.timeout(120000);
  const signal = AbortSignal.any([controller.signal, deadline]);
  const read = (method, input) => api(method, input, {quiet: true, reconnect: false, readTimeout: 15000, signal});
  let resource, url;
  const type = savedMediaType({key});
  const media = document.createElement(type?.startsWith('audio/') ? 'audio' : 'video');
  const session = active = {controller, release};
  const current = () => active === session && !controller.signal.aborted && root.isConnected;
  function release() {
   media.pause();
   if (media.hasAttribute('src')) {
    media.removeAttribute('src');
    media.load();
   }
   media.remove();
   if (url) {
    URL.revokeObjectURL(url);
    url = undefined;
   }
  }
  function showError(code, fallback = 'The saved file could not be read. Check your connection and try again.') {
   if (!current()) return;
   status.hidden = false;
   status.setAttribute('role', 'alert');
   status.dataset.code = code;
   status.textContent = messages[code] ?? fallback;
  }

  button.onclick = () => {
   if (current() && resource) void download(resource, controller.signal).catch(error => { if (current()) report(error.message); });
  };
  media.controls = true;
  media.preload = 'metadata';
  media.setAttribute('aria-label', title);
  media.addEventListener('loadedmetadata', () => {
   if (current() && url) status.hidden = true;
  });
  media.addEventListener('error', () => {
   if (!current() || !url) return;
   const code = media.error?.code;
   release();
   showError(code === 3 ? 'MEDIA_DECODE_FAILED' : 'MEDIA_CODEC_OR_CONTAINER_UNSUPPORTED',
    code === 3 ? 'The browser could not decode this saved media. It may be damaged.' :
     'The browser could not open this media. The format or codec may be unsupported, or the file may be damaged.');
  });

  try {
   resource = await resolve(read, signal);
   if (!current()) return;
   signal.throwIfAborted();
   button.disabled = false;
   const blob = await readSavedMedia(input => read('readFileChunk', input), resource, signal);
   if (!current()) return;
   signal.throwIfAborted();
   url = URL.createObjectURL(blob);
   root.querySelector('[data-media-surface]').append(media);
   media.src = url;
  } catch (error) {
   if (current()) showError(deadline.aborted ? 'MEDIA_READ_TIMEOUT' : error.code ?? 'FILE_READ_FAILED');
  }
 }

 return {open, reset, close: () => { if (active) closeDialog(); }};
}
