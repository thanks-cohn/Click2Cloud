import {stageSettingsFields} from './settings-save.mjs';
import {showUploadsInHistoryKey} from '../src/history/upload-preference.mjs';
import {createLocalPreference} from '../src/chrome/local-preference.mjs';

export const historyV2ViewKey = 'historyV2MetadataVisibilityV1';
export const historyV2FieldLabels = Object.freeze({
  originalFilename:'Original filename', requested:'Requested', completed:'Completed', mime:'File type',
  bytes:'Bytes', proof:'Proof', objectId:'Provider object', saveMethod:'Save method', hostTitle:'Host page',
  sourceUrl:'Source URL', originalUrl:'Original URL', hostUrl:'Host URL', publicUrl:'Public URLs', metadata:'File metadata'
});
const basicFields = ['requested','completed','mime','bytes','proof','objectId','sourceUrl','hostUrl'];
export const historyV2ProviderFields = Object.freeze({
  cloudflare:Object.keys(historyV2FieldLabels),
  google:basicFields, dropbox:basicFields, onedrive:basicFields
});
export const historyV2Providers = Object.freeze({
  cloudflare:'Cloudflare R2', google:'Google Drive', dropbox:'Dropbox', onedrive:'OneDrive'
});
export function normalizeHistoryV2View(value) {
  const providers = {};
  for (const [provider,fields] of Object.entries(historyV2ProviderFields)) {
    const hidden = fields.filter(field => value?.providers?.[provider]?.[field] === false);
    if (hidden.length) providers[provider] = Object.fromEntries(hidden.map(field => [field,false]));
  }
  return {hideNA:value?.hideNA !== false,providers};
}
export function historyV2FieldVisible(settings, provider, field, available) {
  return (available || !settings.hideNA) && settings.providers[provider]?.[field] !== false;
}
export const hasHistoryV2Value = value => value != null && value !== '';
export function createHistoryV2Preference(storage) {
  return createLocalPreference(storage,historyV2ViewKey,normalizeHistoryV2View);
}

export function mountHistoryV2Settings(parent, preference) {
  const section = document.createElement('section');
  section.className = 'history-v2-settings';
  section.innerHTML = `
    <label class="settings-row">Show uploads in History<input type="checkbox" data-show-uploads checked></label>
    <label class="settings-row">Hide N/A fields<input type="checkbox" data-hide-na></label>
    <details><summary>Advanced</summary>${Object.entries(historyV2ProviderFields).map(([provider,fields]) => `
      <details data-history-provider="${provider}"><summary>${historyV2Providers[provider]}</summary>
        ${fields.filter(field=>field!=='hostUrl'&&field!=='sourceUrl').map(field => `<label class="settings-row">${historyV2FieldLabels[field]}<input type="checkbox" data-field="${field}"></label>`).join('')}
        <button type="button">Restore defaults</button>
      </details>`).join('')}</details><p role="status"></p>`;
  const uploadPreference=createLocalPreference(chrome.storage,showUploadsInHistoryKey,value=>value!==false);
  const uploads=section.querySelector('[data-show-uploads]');
  parent.append(section);
  uploads.disabled=true;
  void uploadPreference.ready.then(()=>{
    uploads.checked=uploadPreference.value;uploads.disabled=false;
    stageSettingsFields(section,[uploads],{label:'Save upload visibility',read:async()=>[uploadPreference.value],
      async write(){await uploadPreference.update(()=>uploads.checked);}
    });
  });
  const hideNA=section.querySelector('[data-hide-na]');
  const fields=[hideNA,...section.querySelectorAll('[data-field]')];
  const owner=field=>field.closest('[data-history-provider]')?.dataset.historyProvider;
  const val=(field,settings)=>field===hideNA?settings.hideNA:settings.providers[owner(field)]?.[field.dataset.field]!==false;
  for(const field of fields)field.disabled=true;
  void preference.ready.then(()=>{
    for(const field of fields){field.checked=val(field,preference.value);field.disabled=false;}
    stageSettingsFields(section,fields,{status:section.querySelector('[role=status]'),label:'Save History fields',
      read:async()=>fields.map(field=>val(field,preference.value)),
      async write(changes){
        await preference.update(value=>{
          const next=structuredClone(value);
          for(const {field,value} of changes){
            if(field===hideNA)next.hideNA=value;
            else (next.providers[owner(field)]??={})[field.dataset.field]=value;
          }
          return next;
        });
      }
    });
    for(const group of section.querySelectorAll('[data-history-provider]'))group.querySelector('button').onclick=()=>{
      for(const field of group.querySelectorAll('[data-field]')){
        field.checked=true;field.dispatchEvent(new Event('change'));
      }
    };
  });
}
