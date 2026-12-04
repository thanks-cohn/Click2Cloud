import assert from 'node:assert/strict';
import {dropboxHash,sha256} from '../../src/basic/providers/index.js';

const json = (data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers});
const googleMime='application/vnd.google-apps.folder';
const leaf = filename=>filename.split('/').at(-1);

export function basicDestinationFixture() {
 const root='1234567',drive='fixture-drive';
 const identities={google:['fixture-google'],dropbox:['fixture-dropbox',root],onedrive:['fixture-onedrive',root]};
 const rows=Object.fromEntries(Object.keys(identities).map(provider=>[provider,{
  folders:[],files:[],createCount:0,idCount:0,sessions:new Map()
 }]));
 const controls={};
 const makeFolder=(provider,id)=>{
  if(provider==='google')return {id,name:'redown',mimeType:googleMime,trashed:false,
   appProperties:{redownDestination:'v1'},capabilities:{canAddChildren:true},parents:[root]};
  if(provider==='dropbox')return {'.tag':'folder',id,path_lower:'/redown',name:'redown'};
  return {id,name:'redown',folder:{},parentReference:{id:root,driveId:drive}};
 };
 async function writeFolder(provider,id){
  const row=rows[provider];
  row.createCount++;
  if(controls.holdFolder===provider)await controls.folderGate;
  if(controls.denyFolder===provider)return json({},403);
  if(row.folders.some(folder=>folder.id===id)||provider!=='google'&&row.folders.length)return json({},409);
  const folder=makeFolder(provider,id);
  row.folders.push(folder);
  if(controls.loseFolderAck===provider){
   delete controls.loseFolderAck;
   throw Error('fixture lost create acknowledgment');
  }
  return json(provider==='dropbox'?{metadata:folder}:folder,201);
 }
 async function metadata(provider,file){
  if(!file)return json({error:provider==='dropbox'?{'.tag':'path',path:{'.tag':'not_found'}}:{code:'itemNotFound'}},
    provider==='dropbox'?409:404);
  const {id,name,body,parent}=file;
  const fields={id,name,size:body.length};
  if(provider==='google')return {...fields,trashed:false,parents:[parent],sha256Checksum:await sha256(body)};
  if(provider==='dropbox')return {...fields,'.tag':'file',rev:'fixture-revision',
   path_display:(parent==='root'?'':'/redown')+'/'+name,content_hash:await dropboxHash(body)};
  return {...fields,parentReference:{id:parent,driveId:drive},file:{hashes:{sha256Hash:await sha256(body)}}};
 }
 async function commit(provider,session,bytes){
  assert(session);
  const row=rows[provider];
  if(controls.holdWrite===provider)await controls.writeGate;
  const saved={...session,body:new Uint8Array(bytes),id:session.id??'fixture-file-'+row.files.length};
  row.files.push(saved);
  if(controls.loseWriteAck===provider){
   delete controls.loseWriteAck;
   throw Error('fixture lost file acknowledgment');
  }
  return json(await metadata(provider,saved),201);
 }
 async function fetch(input,options={}){
  const url=new URL(input),{pathname:path,hostname:host}=url,method=options.method??'GET';
  const provider=host.includes('dropbox')?'dropbox':host.includes('googleapis')?'google':'onedrive';
  const row=rows[provider];
  const data=typeof options.body==='string'?JSON.parse(options.body):{};
  if(path.endsWith('/about'))return json({user:{permissionId:identities.google[0]}});
  if(path==='/v1.0/me')return json({id:identities.onedrive[0]});
  if(path.endsWith('/get_current_account'))return json({account_id:identities.dropbox[0],root_info:{home_namespace_id:root}});
  if(path.endsWith('/list_folder'))return json({entries:[],has_more:false});
  if(path==='/drive/v3/files/root')return json({id:root});
  if(path.endsWith('/files/generateIds'))return json({ids:['google-reserved-'+(++row.idCount)]});
  if(path==='/drive/v3/files'&&method==='POST'){
   assert.deepEqual(data.parents,['root']);
   assert.equal(data.name,'redown');
   assert.equal(data.appProperties.redownDestination,'v1');
   const response=await writeFolder(provider,data.id);
   return response.ok&&url.searchParams.get('fields')==='id'?json({id:data.id},201):response;
  }
  if(path==='/drive/v3/files'){
   const query=url.searchParams.get('q');
   assert(query);
   const [,parent,name]=/^'([^']+)' in parents and trashed = false and name = '([^']+)'$/.exec(query)??[];
   if(query.includes("appProperties has { key='redownDestination' and value='v1' }"))
    return json({files:controls.hideGoogleFolderListing?[]:row.folders.filter(folder=>!folder.trashed&&folder.name==='redown'&&folder.mimeType===googleMime&&folder.appProperties?.redownDestination==='v1'&&folder.parents?.includes(root))});
   const files=row.files.filter(file=>file.parent===parent&&file.name===name);
   return json({files:await Promise.all(files.map(file=>metadata(provider,file)))});
  }
  if(path==='/upload/drive/v3/files'){
   const parent=data.parents[0];
   if(parent!=='root'&&!row.folders.some(folder=>folder.id===parent&&!folder.trashed))return json({},404);
   const id=data.id??'google-file-'+row.sessions.size;
   row.sessions.set(id,{id,name:data.name,parent});
   return json({},200,{location:'https://www.googleapis.com/upload/drive/v3/session/'+id});
  }
  if(path.startsWith('/upload/drive/v3/session/'))return commit(provider,row.sessions.get(leaf(path)),options.body);
  if(path.endsWith('/create_folder_v2')){
   assert.deepEqual(data,{path:'/redown',autorename:false});
   return writeFolder(provider,'id:dropbox-redown-'+(row.createCount+1));
  }
  if(path.endsWith('/get_metadata')){
   const {path:requested}=data;
   if(requested==='/redown')return row.folders[0]?json(row.folders[0]):
    json({error:{'.tag':'path',path:{'.tag':'not_found'}}},409);
   const direct=row.files.find(file=>file.id===requested);
   const file=direct??row.files.find(file=>(file.parent==='root'?'':file.parent)+'/'+file.name===requested);
   const value=await metadata(provider,file);
   return value instanceof Response?value:json(value);
  }
  if(path.endsWith('/upload_session/start'))return json({session_id:'fixture-session'});
  if(path.endsWith('/upload_session/finish')){
   const requested=JSON.parse(new Headers(options.headers).get('Dropbox-API-Arg')).commit.path;
   const parent=requested.split('/')[0]||'root';
   if(parent!=='root'&&!row.folders.some(folder=>folder.id===parent))
    return json({error:{'.tag':'path',path:{'.tag':'not_found'}}},409);
   return commit(provider,{name:leaf(requested),parent,id:'id:dropbox-file-'+row.files.length},options.body);
  }
  if(path==='/v1.0/me/drive')return json({id:drive});
  if(path==='/v1.0/me/drive/root')return json({id:root});
  if(path.endsWith('/root:/redown'))return row.folders[0]?json(row.folders[0]):json({error:{code:'itemNotFound'}},404);
  if(path.endsWith('/children')){
   assert.equal(data['@microsoft.graph.conflictBehavior'],'fail');
   assert(path.includes('/items/'+root+'/'));
   return writeFolder(provider,'onedrive-redown-'+(row.createCount+1));
  }
  if(path.endsWith('/createUploadSession')){
   const [,parent,name]=/\/items\/([^/]+):\/([^/]+):\/createUploadSession$/.exec(path);
   if(parent!==root&&!row.folders.some(folder=>folder.id===parent))return json({error:{code:'itemNotFound'}},404);
   const id='onedrive-file-'+row.sessions.size;
   row.sessions.set(id,{id,name:decodeURIComponent(name),parent});
   return json({uploadUrl:'https://fixture.sharepoint.com/put/'+id});
  }
  if(path.startsWith('/put/'))return commit(provider,row.sessions.get(leaf(path)),options.body);
  const relative=/\/items\/([^/]+):\/([^/]+):$/.exec(path);
  const id=decodeURIComponent(leaf(path));
  const file=relative?row.files.find(file=>file.parent===relative[1]&&file.name===decodeURIComponent(relative[2])):
   row.files.find(file=>file.id===id);
  const folder=row.folders.find(folder=>folder.id===id);
  if(folder)return json(folder);
  const value=await metadata(provider,file);
  return value instanceof Response?value:json(value);
 }
 const memory={};
 const storage={
  async get(keys){return Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(key=>[key,structuredClone(memory[key])]));},
  async set(record){Object.assign(memory,structuredClone(record));}
 };
 return {root,drive,rows,controls,fetch,storage,identities,makeFolder,
  grant:provider=>({identity:identities[provider],accessToken:'fixture-token',isCurrent:()=>true})};
}
