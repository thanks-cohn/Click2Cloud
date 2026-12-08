import {authorizationDetails} from './attention-notification.mjs';
import {WAITING, WEB_SOURCE_PERMISSIONS} from '../src/basic/save-protocol.mjs';
import {basicLocations,basicLocationLabel} from '../src/basic/lib/destinations.js';
import {screenshotTargetKey} from '../src/screenshot/rules.mjs';

export const providerLogoutLabel = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m5-12 4 4-4 4m4-4H9"/></svg><span>Log out</span>`;

const providers = [
  ['google', 'Google Drive', 'google-drive.png'],
  ['onedrive', 'OneDrive', 'onedrive.png'],
  ['dropbox', 'Dropbox', 'dropbox.png'],
];
const actionTimeout = {
  'auth.connect': 300000,
  'auth.reconnect': 300000,
  'providers.getStatus': 45000,
  'saves.resume': 120000,
};
const failure = (code, message) => Object.assign(Error(message), {code});

export function createBasicProviderCards({runtime, document, permissions, pulseEnabled = () => true, notifyDetails, windowId, screenshotDefaults}) {
  const stack = document.createElement('div');
  stack.className = 'remote-providers';
  const cards = new Map();
  stack.toggleAttribute('data-compact-feedback',typeof notifyDetails==='function');
  const compact = () => typeof notifyDetails==='function' && document.documentElement.dataset.aesthetic==='onyx';
  let screenshotDefault,defaultRead=0,savingDefault=false;
  function paintScreenshotDefault(card){
    const selected=screenshotDefault?.selected?.provider===card.id;
    const ready=screenshotDefault?.choices.has(card.id);
    card.screenshotDefault.disabled=savingDefault||!ready||!card.isReady;
    card.screenshotDefault.setAttribute('aria-pressed',String(selected));
    card.screenshotDefault.title=selected?'Default screenshot destination':
      ready?'Set '+card.label+' as default screenshot destination':'Choose an available destination in Screenshots.';
  }
  function refreshScreenshotDefault(){
    if(!screenshotDefaults||!stack.isConnected)return;
    const revision=++defaultRead;
    void screenshotDefaults.read().then(result=>{
      if(revision!==defaultRead)return;
      screenshotDefault=result;
      for(const card of cards.values())paintScreenshotDefault(card);
    },()=>{
      if(revision!==defaultRead)return;
      if(screenshotDefault)screenshotDefault={...screenshotDefault,choices:new Map()};
      for(const card of cards.values())paintScreenshotDefault(card);
    });
  }
  function paintActivity(card) {
    card.activity.textContent = card.timer ? 'Success!' : card.active ? 'Working…' :
      card.problem ? 'Needs attention' : '';
    card.activity.hidden = !card.activity.textContent;
    card.activity.toggleAttribute('data-success', !!card.timer);
    // Presentation only: retain the original messages and action states.
    const details=[card.feedback.textContent,card.navigation.textContent,card.availability.textContent].filter(Boolean);
    const full=[...new Set(details)].join(' · ');
    const short=full.length<=16?full:card.feedback.dataset.code==='AUTH_CANCELLED'?'Cancelled':'Needs attention';
    const inline=card.timer?'Success!':card.active?'Working…':full?short:card.activity.textContent;
    card.inline.textContent=inline;
    card.inline.hidden=!inline;
    card.inline.toggleAttribute('data-success',!!card.timer);
    card.meta.title=full||inline||card.caption.textContent;
    if(!full)card.lastDetailNotice=undefined;
    const authorization={provider:card.label,code:card.feedback.dataset.code};
    const branded=!!authorizationDetails(authorization,full);
    if((compact()||branded)&&stack.isConnected&&!document.hidden&&!card.active&&full.length>16&&card.lastDetailNotice!==full){
      // The existing dismissible notice surface owns lifetime; full details
      // also remain in the card's accessible description and tooltip.
      card.lastDetailNotice=full;
      notifyDetails?.(card.label+' · '+full,branded?{authorization,onlyIfBranded:!compact()}:undefined);
    }
  }
  function clearSuccess(card) {
    clearTimeout(card.timer);
    card.timer = null;
    card.animation?.cancel();
    card.animation = null;
    paintActivity(card);
  }
  function success(card, id) {
    if (id && card.lastSuccess === id) return;
    if (id) card.lastSuccess = id;
    if (!pulseEnabled() || !stack.isConnected || document.hidden || card.active) return;
    clearSuccess(card);
    card.timer = setTimeout(() => clearSuccess(card), 920);
    paintActivity(card);
    if (!document.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      card.animation = (compact()?card.inline:card.activity).animate([
        {opacity:.72,transform:'translateY(0)'},
        {opacity:1,transform:'translateY(-2px)',offset:.38},
        {opacity:.72,transform:'translateY(0)'}
      ],{duration:460,iterations:2,easing:'ease-in-out'});
    }
  }
  async function call(op, provider, extra) {
    const response = Promise.resolve().then(async () =>
      runtime.sendMessage({channel: 'redown-basic-v1', api: 1, op, input: {provider, ...extra},
        ...(['auth.connect','auth.reconnect'].includes(op)&&windowId?{windowId:await windowId}:{})})).catch(() => {
      throw failure('BASIC_MESSAGE_REJECTED', 'The provider service connection closed. Reopen the Shelf and try again.');
    });
    let timer;
    const timeout = new Promise((_, reject) => {
      const googleConnect = provider === 'google' && ['auth.connect','auth.reconnect'].includes(op);
      timer = setTimeout(() => reject(failure('BASIC_MESSAGE_TIMEOUT', googleConnect
        ? 'Google Drive took too long to respond. Finish or dismiss any Chrome sign-in prompt and press Connect again.'
        : 'The provider service took too long to respond. Check for an open sign-in window, or reopen the Shelf.')),
      googleConnect ? 120000 : actionTimeout[op] ?? 12000);
    });
    const reply = await Promise.race([response, timeout]).finally(() => clearTimeout(timer));
    if (reply?.ok === false && typeof reply.error?.code === 'string' && typeof reply.error.message === 'string') {
      throw failure(reply.error.code, [reply.error.message, reply.error.nextAction].filter(Boolean).join(' '));
    }
    if (reply?.ok !== true || (!['saves.pending','settings.getMenuDestination'].includes(op) &&
        (!reply.value || typeof reply.value !== 'object'))) {
      throw failure('BASIC_MESSAGE_INVALID', 'The provider service returned no usable response. Reopen the Shelf and try again.');
    }
    return reply.value;
  }
  function paintPending(card, item) {
    if (!WAITING.has(item?.state) || typeof item.id !== 'string') item = null;
    card.pending = item;
    card.continueSave.hidden = !item;
    if (!item) return;
    const needsAccess = item.state === 'AWAITING_SOURCE' && card.offered !== item.id;
    card.continueSave.textContent = needsAccess ? 'Allow web access and continue' : 'Continue save';
    card.continueSave.title = needsAccess ? 'Chrome may ask to grant REDOWN access to HTTP and HTTPS sites.' : '';
  }
  function paint(card, status) {
    card.isReady = status.ready === true && status.connected === true;
    const authenticated = card.isReady && status.authorized !== false;
    const reconnect = status.phase === 'reconnect-needed';
    card.connect.textContent = authenticated ? 'Connected' : reconnect ? 'Reconnect' :
      status.phase === 'connecting' ? 'Connecting…' : status.connected ? 'Reconnect' : 'Connect';
    card.logout.hidden = !status.connected;
    card.caption.textContent=authenticated?'Connected':status.phase==='connecting'?'Connecting…':'';
    card.connect.closest('.remote-provider').toggleAttribute('data-onyx-connected',authenticated);
    card.connect.toggleAttribute('data-authenticated',authenticated);
    card.connect.title = authenticated ? 'Reconnect ' + card.label : '';
    if(authenticated)card.connect.setAttribute('aria-description',card.connect.title);
    else card.connect.removeAttribute('aria-description');
    card.operation = status.connected ? 'auth.reconnect' : 'auth.connect';
    card.availability.textContent = status.ready || !status.connected && ['AUTH_REQUIRED','AUTH_SIGNED_OUT','DISCONNECTED',undefined].includes(status.reason)
      ? '' : [status.message, status.nextAction].filter(Boolean).join(' ');
    paintActivity(card);
    paintScreenshotDefault(card);
  }
  for (const [id, label, icon] of providers) {
    const section = document.createElement('section');
    section.className = 'card remote-provider';
    section.dataset.provider=id;
    section.setAttribute('aria-labelledby', 'remote-provider-' + id);
    section.innerHTML = `<div class="remote-provider-heading">
        <img src="icons/${icon}" width="24" height="24" alt="">
        <div class="remote-provider-title"><h2 id="remote-provider-${id}">${label}</h2><span class="onyx-provider-meta"><span class="onyx-free-caption">Checking connection…</span><span data-inline-feedback role="status" hidden></span><span class="onyx-provider-transfer" role="progressbar" aria-valuemin="0" aria-valuemax="100" hidden><span class="onyx-transfer-fill"></span></span></span></div>
      </div>
      <p role="status" class="remote-provider-activity" data-activity hidden></p>
      <div class="remote-provider-info" id="remote-provider-info-${id}">
        <p class="muted" role="status" data-feedback></p>
        <p class="muted" role="status" data-navigation></p>
        <p class="muted" data-availability></p>
      </div>
      <div class="remote-provider-actions">
        <button type="button" class="primary" data-connect>Connect</button>
        <button type="button" class="provider-logout" data-logout hidden aria-label="Log out of ${label}" title="Log out of ${label}">${providerLogoutLabel}</button>
        <button type="button" data-screenshot-default disabled aria-label="Set ${label} as default screenshot destination" aria-pressed="false" title="Choose an available destination in Screenshots."><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5h4l1.5-2.5h5L16 6.5h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2z"/><circle cx="12" cy="13.5" r="3.5"/></svg></button>
        <button type="button" data-go aria-label="GO TO ${label}"><svg class="onyx-browse-outline" aria-hidden="true" focusable="false" viewBox="0 0 92 44" width="92" height="44"><path d="M91.5 22 V8 A7.5 7.5 0 0 0 84 .5 H0"/><path d="M91.5 22 V36 A7.5 7.5 0 0 1 84 43.5 H0"/></svg><span class="legacy-go-label">GO TO</span><span class="onyx-browse-label"><span class="onyx-browse-word">BROWSE</span><span class="onyx-browse-symbol" aria-hidden="true"><svg class="onyx-folder-closed" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M3 7V5a2 2 0 0 1 2-2h4l3 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 9h18"/></svg><svg class="onyx-folder-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M3 19V5a2 2 0 0 1 2-2h4l3 3h7a2 2 0 0 1 2 2v2"/><path d="M3 19l3-9h16l-3 9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span></span></button>
      </div>
      <button type="button" data-continue hidden>Continue save</button>`;
    const get = key => section.querySelector('[data-' + key + ']');
    const card = {
      id, label, connect: get('connect'), screenshotDefault: get('screenshot-default'), logout: get('logout'), caption:section.querySelector('.onyx-free-caption'), feedback: get('feedback'),
      availability: get('availability'), navigation:get('navigation'), inline:get('inline-feedback'), meta:section.querySelector('.onyx-provider-meta'), continueSave: get('continue'), activity: get('activity'),
      operation: 'auth.connect', revision: 0, request: 0, attemptRevision: 0, active: 0,
    };
    for(const control of [card.connect,card.screenshotDefault,get('go'),card.continueSave])control.setAttribute('aria-describedby','remote-provider-info-'+id);
    cards.set(id, card);
    async function action(button, op, changesStatus = true) {
      if (button.getAttribute('aria-disabled') === 'true') return;
      if (changesStatus) card.revision++;
      const revision = card.revision;
      const request = changesStatus ? ++card.request : 0;
      const current = () => !changesStatus || card.request === request;
      const buttons = button === card.connect ? [] : [button];
      const signingIn = op === 'auth.connect' || op === 'auth.reconnect';
      if(signingIn){
        card.signingIn=true;
        card.connect.textContent='Cancel';
        card.connect.setAttribute('aria-label','Connecting '+card.label+'. Cancel sign-in');
      }
      for (const control of buttons) control.setAttribute('aria-disabled', 'true');
      const feedback = get(changesStatus ? 'feedback' : 'navigation');
      delete feedback.dataset.code;
      card.problem=false;
      feedback.textContent = '';
      card.active++;
      clearSuccess(card);
      let completed = false;
      try {
        const result = await call(op, id);
        if (changesStatus && revision === card.revision) paint(card, result);
        if(current()&&signingIn&&id==='google'&&result.folderPreparation&&result.folderPreparation.state!=='ready'){
          const folder=result.folderPreparation;
          feedback.textContent='ReDown folder: '+(folder.preparationStage??'preparation')+' — '+(folder.failureCode??folder.reason??'unavailable')+
            (folder.httpStatus?' (HTTP '+folder.httpStatus+')':'')+'.';
          card.problem=true;
        }
        completed = current() && (changesStatus ? result.ready === true && result.connected === true && card.isReady : result.opened === true)
          && !card.problem;
      } catch (error) {
        if (current()) {
          card.problem=true;
          feedback.textContent = error.message;
          feedback.dataset.code = error.code;
          if (signingIn) card.connect.textContent = card.isReady ? 'Reconnect' : 'Connect';
        }
      } finally {
        for (const control of buttons) control.removeAttribute('aria-disabled');
        if(signingIn){
          card.signingIn=false;
          card.connect.removeAttribute('aria-label');
          if(card.connect.textContent==='Cancel')card.connect.textContent=card.isReady?'Connected':'Connect';
        }
        card.active--;
        paintActivity(card);
      }
      if (completed) success(card);
      if (current() && op === 'auth.logout' && card.logout.hidden && document.activeElement === button) card.connect.focus();
    }
    card.screenshotDefault.onclick=async()=>{
      const selected=screenshotDefault?.choices.get(id);
      if(!selected||savingDefault||card.screenshotDefault.disabled)return;
      const expected=screenshotDefault.representative;
      savingDefault=true;defaultRead++;
      for(const current of cards.values())paintScreenshotDefault(current);
      try{
        await screenshotDefaults.select(selected,expected);
        const readback=await screenshotDefaults.read();
        if(!readback.selected||screenshotTargetKey(readback.selected)!==screenshotTargetKey(selected))
          throw Error('SCREENSHOT_DEFAULT_WRITE_UNCONFIRMED');
        screenshotDefault=readback;
        card.feedback.textContent='Default screenshot destination saved.';
      }catch{
        card.feedback.textContent='Could not confirm the default screenshot destination. Check Screenshots and try again.';
      }finally{
        savingDefault=false;
        for(const current of cards.values())paintScreenshotDefault(current);
        paintActivity(card);
        refreshScreenshotDefault();
      }
    };
    card.startConnect=()=>action(card.connect,card.operation);
    card.connect.onclick=async()=>{
      if(!card.signingIn)return card.startConnect();
      if(card.cancelling)return;
      card.cancelling=true;
      try{
        const result=await call('auth.cancel',id);
        if(result.state==='cancelled'&&result.browserMayRemain)
          card.feedback.textContent='Sign-in cancelled here. Close any remaining browser sign-in window.';
      }catch(error){card.feedback.textContent=error.message;}
      finally{card.cancelling=false;paintActivity(card);}
    };
    card.logout.onclick = () => action(card.logout, 'auth.logout');
    const go = get('go');
    go.onclick = () => action(go, 'providers.goTo', false);
    card.continueSave.onclick = async () => {
      const item = card.pending, feedback = get('feedback');
      if (!item || card.continueSave.disabled) return;
      card.continueSave.disabled = true;
      card.active++;
      clearSuccess(card);
      let confirmed = false;
      try {
        if (item.state === 'AWAITING_SOURCE' && card.offered !== item.id) {
          card.offered = item.id;
          // Call directly from the gesture. Chrome owns the approval and may
          // require changing Site access in its own UI.
          let grant;
          try { grant = await permissions?.request?.({origins: [...WEB_SOURCE_PERMISSIONS]}); } catch {}
          if (!grant) {
            if (card.pending?.id === item.id) paintPending(card, item);
            feedback.textContent = 'Approve REDOWN’s site access in Chrome, then continue this save.';
            return;
          }
        }
        feedback.textContent = 'Continuing the pending save…';
        const result = await call('saves.resume', id, {id:item.id});
        if (card.pending?.id === item.id) paintPending(card, WAITING.has(result.state) ? result : null);
        feedback.textContent = WAITING.has(result.state) ? result.message ?? '' : '';
        confirmed = result.state === 'SAVED' && result.confirmed === true;
      } catch (error) {
        if (error.code === 'PENDING_SAVE_NOT_FOUND' && card.pending?.id === item.id) paintPending(card, null);
        card.problem=true;
        feedback.textContent = error.message;
      } finally {
        card.continueSave.disabled = false;
        card.active--;
        paintActivity(card);
      }
      if (confirmed) success(card,item.id);
    };
    stack.append(section);
  }
  let loaded = false;
  function mount(placeholder) {
    placeholder.replaceWith(stack);
    refreshScreenshotDefault();
    if (loaded) { for(const card of cards.values())paintActivity(card); return; }
    loaded = true;
    for (const [id, card] of cards) {
      const revision = card.revision;
      void call('providers.getStatus', id).then(status => {
        if (revision === card.revision) paint(card, status);
      }, error => {
        if (revision !== card.revision) return;
        card.availability.textContent = error.message;
        card.problem=true;
        paintActivity(card);
      });
      const attempt = card.attemptRevision;
      void call('saves.pending', id).then(item => {
        if (attempt === card.attemptRevision) paintPending(card, item);
      }, () => {});
    }
  }
  function onStatus(status) {
    const card = cards.get(status?.provider);
    if (!card || typeof status.ready !== 'boolean' || typeof status.connected !== 'boolean') return;
    card.revision++;
    if(status.ready&&status.connected&&card.feedback.dataset.code==='BASIC_MESSAGE_TIMEOUT'){
      delete card.feedback.dataset.code;
      card.feedback.textContent='';
      card.problem=false;
    }
    paint(card, status);
    refreshScreenshotDefault();
  }
  function onAttempt(item) {
    const card = cards.get(item?.provider);
    if (!card) return;
    card.attemptRevision++;
    if (WAITING.has(item.state)) paintPending(card, item);
    else if (card.pending?.id === item.id) paintPending(card, null);
    if (item.state === 'SAVED' && item.confirmed === true && !card.active) success(card,item.id);
  }
  function showRecovery(provider) {
    const card = cards.get(provider === 'google-drive' ? 'google' : provider);
    if (!card) return;
    card.connect.closest('.remote-provider').scrollIntoView({block: 'nearest'});
  }
  function mountMenuSettings(container) {
    for (const [provider,name] of providers) {
      void call('settings.getMenuDestination',provider).then(preference => {
        if (!preference || !container.isConnected) return;
        const row = document.createElement('label'), select = document.createElement('select');
        const feedback = document.createElement('p');
        feedback.setAttribute('role','status');
        row.className = 'settings-row';
        row.append(name + ' save destination',select);
        select.dataset.basicSaveDestination = provider;
        for (const location of basicLocations)
          select.add(new Option(basicLocationLabel(location),location));
        select.value = preference.location;
        let saved = preference.location;
        const {accountId,rootId} = preference;
        select.onchange = async () => {
          select.disabled = true;
          feedback.textContent = '';
          try {
            const next = await call('settings.setMenuDestination',provider,{accountId,rootId,location:select.value});
            saved = next.location;
          } catch (error) { feedback.textContent = error.message; }
          finally { select.value = saved; select.disabled = false; }
        };
        container.append(row,feedback);
      }).catch(error => {
        if (!container.isConnected) return;
        const feedback = document.createElement('p');
        feedback.setAttribute('role','status');
        feedback.textContent = name + ' save destination unavailable. ' + error.message;
        container.append(feedback);
      });
    }
  }
  return {mount, mountMenuSettings, refreshScreenshotDefault, onStatus, onAttempt, showRecovery, connect(provider){return cards.get(provider)?.startConnect();}, clearSuccesses(){for (const card of cards.values()) clearSuccess(card);}};
}
