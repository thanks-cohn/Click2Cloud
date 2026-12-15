// Run from a full checkout to regenerate the page API data contract.
import { discover } from '../../../../redown-mini/src/presentation.mjs';
const { defaults, visual } = discover();
const shape = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const natural = { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER };
const token = { type: 'string', pattern: '^[a-zA-Z0-9_.-]{1,80}$' };
const flag = { type: 'boolean' };
const column = (c) => shape(Object.fromEntries(Object.keys(defaults[c]).map((id) => [id, flag])));
const preferences = shape({
  version: { const: 1 },
  revision: natural,
  open: column('open'),
  closed: column('closed'),
  visual: shape(Object.fromEntries(Object.entries(visual).map(([k, v]) => [k, { enum: v }]))),
});
const signal = shape({
  version: { const: 1 },
  started: natural,
  type: token,
  code: token,
  state: token,
  kind: token,
  action: token,
  operationId: token,
  folderError: flag,
  menuReady: flag,
  unchanged: flag,
  omitted: flag,
});
signal.required = ['version', 'started', 'type'];
signal.if = { properties: { type: { const: 'save' } } };
signal.then = {
  required: ['kind', 'state'],
  properties: {
    kind: { enum: ['native', 'screenshot'] },
    state: {
      enum: ['preparing', 'prepared', 'pending', 'complete', 'partial', 'uncertain', 'failed', 'rejected'],
    },
  },
};
const change = {
  oneOf: [
    ...['open', 'closed'].map((c) =>
      shape({
        action: { const: 'set' },
        id: { enum: Object.keys(defaults[c]) },
        context: { const: c },
        value: flag,
      }),
    ),
    ...Object.entries(visual).map(([id, values]) =>
      shape({ action: { const: 'visual' }, id: { const: id }, value: { enum: values } }),
    ),
    shape({ action: { const: 'import' }, value: { $ref: '#/$defs/preferences' } }),
    shape({ action: { enum: ['mute', 'defaults'] } }),
  ],
};
console.log(
  JSON.stringify(
    {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      title: 'Mini 0.1.16 normalized signal, preferences or request',
      oneOf: [{ $ref: '#/$defs/signal' }, { $ref: '#/$defs/preferences' }, { $ref: '#/$defs/change' }],
      $defs: { signal, preferences, change },
      examples: [defaults],
    },
    null,
    2,
  ),
);
