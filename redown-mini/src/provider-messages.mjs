// UI copy only. Provider status and save behavior are owned by the existing runtime.
const fallback = Object.freeze({
  disconnected: 'Connect to get started.',
  connecting: 'Almost there!',
  connected: 'Ready when you are!',
  folderPending: 'Getting your folder ready…',
  folderReady: 'All settled in!',
  expired: 'Please reconnect.',
  error: 'Something went wrong. Please try again.',
  ready: 'Saves go to Downloads.'
});

export function providerCondition(provider, status, selected) {
  if (provider === 'local') return 'ready';
  const problem = provider === 'google'
    ? status.connectionError ?? (selected && status.folderError)
    : status.connectionError || (selected && status.folderError);
  if (problem) return problem === provider.toUpperCase() + '_TOKEN_EXPIRED' ? 'expired' : 'error';
  if (status.state === 'connecting') return 'connecting';
  if (status.state !== 'connected') return 'disconnected';
  if (status.folderPending) return 'folderPending';
  if (status.folderReady && (provider !== 'google' || selected)) return 'folderReady';
  return 'connected';
}

export function providerMessage(messages, provider, condition) {
  const value = messages?.[provider]?.[condition];
  return typeof value === 'string' && value.trim() ? value : fallback[condition] ?? fallback.error;
}

export async function loadProviderMessages(fetcher = fetch) {
  try {
    const response = await fetcher(new URL('./provider-messages.json', import.meta.url));
    if (!response.ok) return {};
    return await response.json();
  } catch {
    return {};
  }
}
