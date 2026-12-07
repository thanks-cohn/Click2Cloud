import {createLocalPreference} from '../chrome/local-preference.mjs';

export const visualFeedbackKey = 'aestheticVisualFeedbackV1';
export const feedbackAccentKey = 'aestheticFeedbackAccentV1';
export const feedbackSwitches = Object.freeze({
  cardPulse:'Provider card success pulse',
  projectile:'Energy projectile',
  rapidClicks:'Rapid-click escalation',
  toolbar:'Toolbar transmission',
  notifications:'Show success notifications',
});
export const noticeSwitches = Object.freeze({
  notificationMaster:'Show notifications',
  welcome:'Welcome',
  firstCloud:'Your First Cloud',
  screenshotCaptured:'Screenshot Captured',
  storageFull:'Storage Full',
  authorizeToSave:'Authorize to Save',
  stillOpen:'Still Open',
  connectionLost:'Oh, Cloud!',
  welcomeHome:'Welcome Home!',
});
const defaultDebugPopups = true;

export function notificationAllowed(preference, category, diagnosticFallback = false) {
  const {confirmed,value} = preference;
  return confirmed === true && value.notificationMaster !== false &&
    (!category || value[category] !== false) &&
    (category && !diagnosticFallback || value.debugPopups !== false);
}

export const flightDurations = Object.freeze({slow:850,normal:475,fast:250});
const colorModes = ['random','theme'];

export function normalizeVisualFeedback(value) {
  const flags = Object.fromEntries(Object.keys(feedbackSwitches).map(key => [key,value?.[key] !== false]));
  const notices = Object.fromEntries(Object.keys(noticeSwitches).map(key => [key,value?.[key] !== false]));
  const debugPopupChoice = value?.debugPopupChoice ?? (typeof value?.debugPopups === 'boolean' ? value.debugPopups : 'default');
  return Object.freeze({...flags,...notices,
    debugPopupChoice:typeof debugPopupChoice === 'boolean' ? debugPopupChoice : 'default',
    debugPopups:typeof debugPopupChoice === 'boolean' ? debugPopupChoice : defaultDebugPopups,
    notificationsWhileOpen:value?.notificationsWhileOpen!==false,
    notificationHover:value?.notificationHover!==false,
    notificationStyle:value?.notificationStyle==='classic'?'classic':'cloud',
    notificationPosition:value?.notificationPosition==='center'?'center':'bottom-right',
    notificationSize:['small','standard','large'].includes(value?.notificationSize)?value.notificationSize:'large',
    speed:Object.hasOwn(flightDurations,value?.speed) ? value.speed : 'normal',
    colors:colorModes.includes(value?.colors) ? value.colors : 'random'
  });
}

export function createVisualFeedbackPreference(storage) {
  return createLocalPreference(storage,visualFeedbackKey,normalizeVisualFeedback,({debugPopupChoice,debugPopups,...stored}) =>
    debugPopupChoice === 'default' ? stored : {...stored,debugPopups});
}
