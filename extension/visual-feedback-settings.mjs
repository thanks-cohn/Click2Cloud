import {mountNotificationPreviews} from './notification-previews.mjs';
import {authNoticeSwitches,feedbackSwitches,noticeSwitches} from '../src/aesthetic/visual-feedback.mjs';

export function mountVisualFeedbackSettings(parent, preference, notifications) {
  const section = document.createElement('section');
  section.className = 'visual-feedback-settings';
  section.innerHTML = `<h3>Visual Feedback</h3>
    ${Object.entries(feedbackSwitches).filter(([key])=>key!=='notifications').map(([key,label]) => `<label class="settings-row">${label}<input type="checkbox" name="${key}"></label>`).join('')}
    <fieldset data-notice-settings><legend>Automatic notifications</legend>
      ${Object.entries(noticeSwitches).map(([key,label])=>`<label class="settings-row">${label}<input type="checkbox" name="${key}"></label>`).join('')}
      <label class="settings-row">Show debug popups <select name="debugPopupChoice"><option value="default">Use default</option><option value="true">Yes</option><option value="false">No</option></select></label>
    </fieldset>
    <fieldset><legend>Provider authentication</legend>
      ${Object.entries(authNoticeSwitches).map(([key,label])=>`<label class="settings-row">${label}<input type="checkbox" name="${key}"></label>`).join('')}
    </fieldset>
    <fieldset data-success-settings><legend>Save Success Notifications</legend>
      <label class="settings-row">Show success notifications <select name="notifications"><option value="true">Yes</option><option value="false">No</option></select></label>
      <fieldset><legend>Success animation — choose your preferred style</legend><label class="settings-row"><span>Classic R</span><input type="radio" name="notificationStyle" value="classic"></label><label class="settings-row"><span>Cloud Celebration</span><input type="radio" name="notificationStyle" value="cloud"></label></fieldset>
      <label class="settings-row">Show while Shelf is open <select name="notificationsWhileOpen" data-notification-option><option value="true">Yes</option><option value="false">No</option></select></label>
      <label class="settings-row">Dismiss on hover <select name="notificationHover" data-notification-option><option value="true">Yes</option><option value="false">No</option></select></label>
      <div class="settings-row"><label for="success-notice-position">Position</label><select id="success-notice-position" name="notificationPosition" data-notification-option><option value="center">Center</option><option value="bottom-right">Bottom-right</option></select></div>
      <div class="settings-row"><label for="success-notice-size">Size</label><select id="success-notice-size" name="notificationSize" data-notification-option><option value="small">Small</option><option value="standard">Standard</option><option value="large">Large</option></select></div>
    </fieldset>
    <fieldset><legend>Energy Projectile</legend>
      <label class="settings-row">Average speed <select name="speed"><option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option></select></label>
      <label class="settings-row">Colors <select name="colors"><option value="random">Randomized colors</option><option value="theme">Match active theme</option></select></label>
    </fieldset><button type="button" data-save-feedback>Save visual feedback</button> <p role="status"></p>`;
  const controls = [...section.querySelectorAll('input,select')];
  const feedback = section.querySelector('[role=status]'),save=section.querySelector('[data-save-feedback]');
  const draft=new Map();
  let saving=false;
  const pendingMessage='Unsaved changes. Select Save visual feedback to apply them.';
  const preview=()=>({...preference.value,...Object.fromEntries(draft)});
  function paint() {
    const value=preview();
    save.disabled=saving||!draft.size||!preference.confirmed;
    for (const control of controls) {
      const setting = value[control.name];
      if (control.type === 'radio') control.checked = control.value === setting;
      else if (control.type === 'checkbox') control.checked = setting;
      else control.value = String(setting);
      control.disabled=!preference.confirmed;
      if(control.hasAttribute('data-notification-option'))control.disabled=!preference.confirmed||!value.notifications;
    }
  }
  for (const control of controls) control.onchange = () => {
    if(control.type==='radio'&&!control.checked)return;
    const value = control.type==='checkbox' ? control.checked :
      control.value==='true'||control.value==='false' ? control.value==='true' : control.value;
    if(!saving&&value===preference.value[control.name])draft.delete(control.name);
    else draft.set(control.name,value);
    feedback.textContent=draft.size?pendingMessage:'';
    paint();
  };
  save.onclick=async()=>{
    const changes=Object.fromEntries(draft);
    saving=true;feedback.textContent='Saving visual feedback…';paint();
    try{
      const saved=await preference.update(current=>({...current,...changes}));
      if(Object.entries(changes).some(([key,value])=>saved[key]!==value))throw Error('VISUAL_FEEDBACK_UNCONFIRMED');
      for(const [key,value] of Object.entries(changes))if(draft.get(key)===value)draft.delete(key);
      feedback.textContent=draft.size?'Saved. New edits are pending.':'Saved.';
    }catch{feedback.textContent='Save could not be confirmed. Your edits are available to retry.';}
    finally{saving=false;paint();}
  };
  parent.append(section);
  const retry=document.createElement('button');
  retry.type='button';retry.textContent='Retry loading preferences';
  retry.onclick=()=>void preference.read().then(()=>{feedback.textContent=draft.size?pendingMessage:'';},()=>{feedback.textContent='Visual feedback preferences could not be read.';});
  const confirmation=document.createElement('div');
  confirmation.append(save,retry,feedback);
  const unsubscribe=preference.subscribe(()=>{retry.hidden=preference.confirmed;paint();});
  retry.hidden=true;
  void preference.ready.then(()=>{if(!preference.confirmed){retry.hidden=false;feedback.textContent='Visual feedback preferences could not be read.';}});
  const stopPreviews=mountNotificationPreviews(parent,{get value(){return preview();}},
    [...section.querySelectorAll('[data-notice-settings],[data-success-settings]'),confirmation],notifications);
  paint();
  return ()=>{unsubscribe();stopPreviews();};
}
