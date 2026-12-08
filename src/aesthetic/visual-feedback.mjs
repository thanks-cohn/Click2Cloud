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
  notificationMaster:'Show ordinary notifications',
  welcome:'Welcome',
  firstCloud:'Your First Cloud',
  screenshotCaptured:'Screenshot Captured',
  storageFull:'Storage Full',
  authorizeToSave:'Authorize to Save',
  stillOpen:'Still Open',
});
const legacyAuthSwitches=['connectionLost','welcomeHome'];
export const authNoticeSwitches=Object.freeze({
  loginNotifications:'Login Notifications',
  authSuccessNotifications:'Success Notifications'
});
const authNotices=Object.freeze({
  'connection-lost':'loginNotifications',
  'welcome-home':'authSuccessNotifications',
  'provider-hello':'authSuccessNotifications'
});
const defaultDebugPopups = true;

export function notificationAllowed(preference, category, diagnosticFallback = false) {
  const {confirmed,value} = preference??{};
  if(category&&!Object.hasOwn(noticeSwitches,category)&&category!=='notifications'&&!legacyAuthSwitches.includes(category))return false;
  return confirmed === true && value != null && typeof value === 'object' && value.notificationMaster !== false &&
    (!category || value[category] !== false) &&
    (category && !diagnosticFallback || value.debugPopups !== false);
}

// Stable presentation types. Null denotes a technical notice without a customer category.
export const notificationTypes = Object.freeze({
  'verified-save':'notifications',
  'configuration-saved':'notifications',
  'storage-full':'storageFull',
  'welcome':'welcome',
  'true-remote-welcome':'welcome',
  'first-cloud':'firstCloud',
  'screenshot-captured':'screenshotCaptured',
  'authorize-to-save':'authorizeToSave',
  'still-open':'stillOpen',
  ...authNotices,
  'shelf-diagnostic':null,
  'preparing-worker':null,
  'initialization-paused':null,
});

/** @param {ReturnType<typeof createVisualFeedbackPreference>} preference
 * @param {keyof typeof notificationTypes} type
 */
export function notificationEligible(preference, type) {
  if(Object.hasOwn(authNotices,type))
    return preference?.confirmed===true&&preference.value?.[authNotices[type]]===true;
  return Object.hasOwn(notificationTypes,type) && notificationAllowed(preference,notificationTypes[type]);
}

export const flightDurations = Object.freeze({slow:850,normal:475,fast:250});
const colorModes = ['random','theme'];

export function normalizeVisualFeedback(value) {
  const flags = Object.fromEntries(Object.keys(feedbackSwitches).map(key => [key,value?.[key] !== false]));
  const notices = Object.fromEntries([...Object.keys(noticeSwitches),...Object.keys(authNoticeSwitches),...legacyAuthSwitches].map(key => [key,value?.[key] !== false]));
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

function validateStoredFeedback(value){
  if(value===undefined)return;
  const switches=[...Object.keys(noticeSwitches),...Object.keys(authNoticeSwitches),...legacyAuthSwitches,'notifications','notificationsWhileOpen','notificationHover','debugPopups'];
  if(!value||typeof value!=='object'||Array.isArray(value)||
     switches.some(key=>Object.hasOwn(value,key)&&typeof value[key]!=='boolean')||
     Object.hasOwn(value,'debugPopupChoice')&&value.debugPopupChoice!=='default'&&typeof value.debugPopupChoice!=='boolean')
    throw Error('VISUAL_FEEDBACK_UNCONFIRMED');
}

export function createVisualFeedbackPreference(storage) {
  return createLocalPreference(storage,visualFeedbackKey,normalizeVisualFeedback,({debugPopupChoice,debugPopups,...stored}) =>
    debugPopupChoice === 'default' ? stored : {...stored,debugPopups},
    {validateStored:validateStoredFeedback,verifyWrite:true});
}
