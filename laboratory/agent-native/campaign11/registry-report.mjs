// Source-only reflection over existing registries. It never creates a product API instance.
import { toolRegistry } from '../../../src/api/service.mjs';
import { help } from '../../../redown-mini/src/api.mjs';

const related = new Map(Object.entries({
  describeCapabilities: 'help', getConfiguration: 'status', getEngineHealth: 'diagnostics',
  exportScreenshotManifest: 'manifest.export', validateScreenshotManifest: 'manifest.validate',
  applyScreenshotManifest: 'manifest.apply', exportMenuManifest: 'manifest.export',
  getMenuManifestDraft: 'status', previewMenuManifest: 'manifest.preview', discardMenuManifest: 'manifest.discard',
  commitMenuManifest: 'manifest.apply', undoMenuManifest: 'manifest.undo', inspectNativeACK: 'status',
  reconcileNativeMenu: 'menu.reconcile', listCommands: 'help', getShortcutBindings: 'status',
  getProviderConnections: 'connections.list'
}));
const mini = new Set(help().map(operation => operation.id));
const scopes = {};
const methods = toolRegistry.map(tool => {
  const operation = related.get(tool.name) ?? null;
  if (operation && !mini.has(operation)) throw Error('Mapping references missing Mini operation');
  scopes[tool.scope] = (scopes[tool.scope] ?? 0) + 1;
  return { regular: tool.name, scope: tool.scope, originalEffectful: tool.effectful, mini: operation,
    disposition: operation ? 'scoped-overlap' : 'open' };
});
if (methods.length !== 82 || new Set(methods.map(row => row.regular)).size !== methods.length) {
  throw Error('Unexpected .21 operation registry');
}
console.log(JSON.stringify({ schemaVersion: 1, regularApi: '3+1.1', regularMethods: methods.length,
  scopes, miniOperations: mini.size, scopedOverlap: methods.filter(row => row.mini).length, methods }, null, 2));
