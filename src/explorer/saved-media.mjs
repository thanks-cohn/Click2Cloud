import {objectETag} from './file-api.mjs';
import {readPreviewBytes} from './image-preview.mjs';

export const mediaPreviewLimit = 64 * 1024 * 1024;
const formats = Object.freeze({
 mp4: 'video/mp4',
 m4v: 'video/mp4',
 webm: 'video/webm',
 mp3: 'audio/mpeg'
});
const fail = code => { throw Object.assign(Error(code), {code}); };
const identity = (size, etag) => {
 if (!Number.isSafeInteger(size) || size < 0) fail('OBJECT_IDENTITY_UNAVAILABLE');
 return {size, etag: objectETag(etag)};
};

export function savedMediaType(entry) {
 if (entry?.folder || typeof entry?.key !== 'string') return null;
 const extension = /\.([a-z0-9]+)$/i.exec(entry.key)?.[1]?.toLowerCase();
 return Object.hasOwn(formats, extension) ? formats[extension] : null;
}

// Resolve an object shown in Explorer. A stale listing may not silently change
// the file being played to a newer version at the same key.
export async function explorerMediaObject(api, source, entry, signal) {
 signal.throwIfAborted();
 const {key} = entry;
 const result = await api('fileMetadata', {source, key});
 signal.throwIfAborted();
 if (result.state !== 'completed') fail(result.code ?? 'FILE_READ_FAILED');
 const object = result.data?.object;
 if (object?.key !== key || object.folder) fail('RESULT_NOT_FOUND');
 const proof = identity(object.size, object.etag);
 if ((entry.etag !== undefined && objectETag(entry.etag) !== proof.etag) ||
     (Number.isSafeInteger(entry.size) && entry.size !== proof.size) ||
     (entry.version && object.version && entry.version !== object.version)) fail('OBJECT_CHANGED');
 return {source, key, displayName: entry.displayName, ...proof};
}

// Read the durable receipt separately from GO TO. Keeping its strong ETag on
// every range closes the replacement window after the existing location check.
export async function historyMediaObject(api, operationId, key, signal) {
 signal.throwIfAborted();
 const records = await api('inspectRemoteHistory', {operationIds: [operationId], customer: true});
 signal.throwIfAborted();
 const saved = records.find(record => record.operationId === operationId);
 const receipt = saved?.receipt, destination = receipt?.destination ?? saved?.destination;
 if (saved?.state !== 'verified' || receipt?.key !== key || !destination) fail('VERIFIED_RESULT_REQUIRED');
 const proof = identity(receipt.size, receipt.etag);
 const {target: source, highlightKey} = await api('openRemoteResult', {operationId});
 signal.throwIfAborted();
 if (highlightKey !== key || source?.provider !== 'cloudflare' ||
     !['connectionId', 'accountId', 'bucketName'].every(field => source[field] === destination[field]) ||
     source.prefix !== key.slice(0, key.lastIndexOf('/') + 1)) fail('RESULT_CHANGED');
 return {source, key, ...proof};
}

export async function readSavedMedia(read, resource, signal) {
 const type = savedMediaType(resource);
 if (!type) fail('MEDIA_TYPE_UNSUPPORTED');
 const {size, etag} = identity(resource.size, resource.etag);
 if (!size) fail('MEDIA_EMPTY');
 if (size > mediaPreviewLimit) fail('PREVIEW_SIZE_LIMIT');
 const {blob, done} = await readPreviewBytes(read, {...resource, size, etag}, {
  limit: mediaPreviewLimit, signal, concurrency: 1
 });
 if (!done || blob.size !== size) fail('RANGE_RESPONSE_INVALID');
 return blob.slice(0, size, type);
}
