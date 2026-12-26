// macOS debug server only. A new loopback server and temporary workspace are
// created per run. No system source, external account or model is connected.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import connector from '../component/connector/dictionary.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}

const {AIDES_COMPONENT_CLI:cli,AIDES_DEBUG_SERVER:server} = process.env
assert.ok(cli && server && isAbsolute(cli) && isAbsolute(server))
const archive = process.argv[2]
const verify = JSON.parse(execFileSync(process.execPath,[cli,'verify',archive,archive+'.sha256','--json']))
assert.equal(verify.id,'dictionary')
const zip = readFileSync(archive).toString('base64')
const uuid = () => randomUUID().toUpperCase()
const listener = createServer().listen(0,'127.0.0.1')
await once(listener,'listening')
const {port} = listener.address()
listener.close()
await once(listener,'close')
const root = realpathSync(mkdtempSync(join(tmpdir(),'dictionary-test-')))
const data = join(root,'workspace')
const env = {PATH:'/usr/bin:/bin:/usr/sbin:/sbin',HOME:root,TMPDIR:root,AIDES_DATA_DIR:data,
  AIDES_TEST_COMPONENT_ROOT:data,AIDES_MODEL_CACHE_DIR:join(root,'weights'),
  AIDES_HOST:'127.0.0.1',AIDES_PORT:String(port)}
const child = spawn(server,['serve'],{cwd:root,env,stdio:'ignore'})
const stopped = once(child,'exit').catch(()=>[])
const stop = () => child.kill('SIGTERM')
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
let token
async function call(route,body) {
  const response = await fetch('http://127.0.0.1:'+port+'/api/v1/'+route,{
    redirect:'error',signal:AbortSignal.timeout(10000),method:body?'POST':'GET',
    body:body && JSON.stringify(body),
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})}
  })
  if (!response.ok) throw Error([route,body?.action,body?.operation,response.status].filter(Boolean).join(' '))
  return response.json()
}

try {
  for(let attempt=0;;attempt++){
    assert.ok(child.pid && child.exitCode===null && attempt<100,'No disposable server')
    if(await call('health').then(result=>result.status==='ok',()=>false)) break
    await delay(100)
  }
  const code = execFileSync(server,['invite'],{cwd:root,env,encoding:'utf8'}).trim()
  token = (await call('pair',{name:'Dictionary fixture',code})).token
  assert.ok(token)
  const area = uuid()
  await call('areas',{name:'Test words',icon:'book',id:area})
  const api = (action,fields={}) => call('components/manage',{action,...fields,
    ...(['catalog','bind','invoke','approve','page'].includes(action)?{hostCapabilities:{apple:1,chatSummary:1}}:{})})
  const catalog = () => api('catalog',{area,localeCapability:3})
  const edit = async (action,fields) => api(action,{revision:(await catalog()).revision,...fields})
  const {workspaceID,installations} = await catalog()
  assert.ok(workspaceID && !installations.length)
  const {installation,generation} = await edit('install',{zip})
  const membership = {area,workspaceID,installation,generation}
  await edit('join',membership)
  async function bind(kind,entry,settings={}) {
    await edit('bind',{binding:{area,installation,kind,entry,enabled:true,...settings}})
    const binding = (await catalog()).bindings.find(b=>b.area===area && b.kind===kind && b.entry===entry)
    assert.ok(binding?.enabled)
    return binding
  }
  const {dataset} = await edit('createDataset',{area,installation,entry:'dictionary',name:'Test terms'})
  const operations = connector.operations.filter(op=>op.execution.adapter!=='host').map(op=>op.id)
  const grant = await bind('connector','dictionary',{dataset,operations})
  await bind('skill','explain')
  const panel = await bind('view','panel',{connector:grant.id})
  const words = await bind('view','vocabulary',{connector:grant.id})
  const active = (await catalog()).installations.find(i=>i.id===installation)
  assert.deepEqual(active.hostRequirements,{apple:1,chatSummary:1})
  assert.deepEqual(active.locales.en,en)
  assert.deepEqual(active.locales['zh-Hans'],zh)
  const scope = page => ({workspaceID,area,binding:page.id,version:page.version,presentationVersion:4})
  const invoke = (page,source,input,readOnly=false,operation=source) => api('invoke',{
    ...scope(page),operation,source,input,readOnly,requestID:uuid(),timeZone:'UTC',locale:'en'})
  const read = async (page,source,input,operation=source) => {
    const result = await invoke(page,source,input,true,operation)
    assert.equal(result.status,'ok')
    return result.data
  }
  const save = async (page,source,input,operation=source,allow=true) => {
    const result = await invoke(page,source,input,false,operation)
    assert.equal(result.status,'waiting')
    const receipt = await api('approve',{...scope(page),approval:result.approval,allow})
    assert.equal(receipt.status,allow?'ok':'denied')
    if (allow) assert.equal(receipt.data.changed,1)
    return receipt.data
  }
  const history = () => read(panel,'recent',{limit:1},'history')
  const entries = (term='',favorites=false) => read(words,'entries',{term,page:1,favorites})
  for(const view of [words,panel]) {
    const loaded = await api('page',scope(view))
    const local = JSON.parse(readFileSync(new URL('../component/views/'+view.entry+'.json',import.meta.url)))
    assert.deepEqual(loaded.page,local)
  }
  await assert.rejects(invoke(panel,'lookup',{text:'词'}),/ (400|403|409)$/)
  console.log('PASS both pages, Skill, locales and denial without Apple scope')

  const empty = await history()
  assert.deepEqual(empty.items,[])
  const term = '风筝 kite'
  const favorite = {id:uuid(),term,meaning:'',example:'',note:'',favorite:true}
  const add = {revision:empty.revision,records:[favorite]}
  await save(panel,'favorite',add,'add',false)
  assert.equal((await entries()).total,0)
  await save(panel,'favorite',add,'add')
  const saved = await entries('KITE',true)
  assert.deepEqual(saved.items,[{...favorite,version:1}])
  await assert.rejects(save(words,'add',{revision:saved.revision,records:[{...favorite,id:uuid()}]}),/ (400|403|409)$/)
  const entry = {...saved.items[0],meaning:'纸做的玩具',example:'A red kite flew by.',note:'春天'}
  const update = {revision:saved.revision,records:[entry]}
  await save(words,'edit',update)
  await assert.rejects(save(words,'edit',update),/ (400|403|409)$/)
  const updated = await entries('风',true)
  assert.deepEqual(updated.items,[{...entry,version:2}])
  console.log('PASS declined save, favorite, personal definition, example, search and stale edit')

  for(const word of [term,'another term',term]) {
    const current = await history()
    const draft = await invoke(panel,'prepare',{term:word,revision:current.revision,history:current.items})
    assert.equal(draft.status,'ok')
    assert.deepEqual(await history(),current)
    await save(panel,'remember',draft.data)
  }
  const recent = await history()
  assert.deepEqual(recent.items,[{id:'recent',version:3,terms:term+'\nanother term'}])
  await save(panel,'clear',{id:'recent',version:3,revision:recent.revision})
  assert.deepEqual((await history()).items,[])
  assert.deepEqual((await entries()).items,updated.items)
  console.log('PASS history preview, deduplication, clearing and favorite isolation')

  const first = await entries()
  const other = {...favorite,id:uuid(),term:'word two',favorite:false}
  await save(words,'add',{revision:first.revision,records:[other]})
  const all = await entries()
  assert.equal(all.total,2)
  assert.equal((await entries('',true)).total,1)
  await save(words,'remove',{id:other.id,version:1,revision:all.revision})
  assert.deepEqual((await entries()).items,updated.items)
  const otherArea = uuid()
  await call('areas',{name:'Other Area',icon:'book',id:otherArea})
  const pending = await invoke(words,'remove',{id:entry.id,version:2,revision:(await entries()).revision})
  assert.equal(pending.status,'waiting')
  const confirm = {...scope(words),approval:pending.approval,allow:true}
  await assert.rejects(api('approve',{...confirm,area:otherArea}),/ (400|403|404|409)$/)
  assert.deepEqual((await entries()).items,updated.items)
  await edit('leave',membership)
  await assert.rejects(api('approve',confirm),/ (400|403|404|409)$/)
  await assert.rejects(entries(),/ (400|403|404|409)$/)
  await edit('uninstall',{installation})
  const final = await catalog()
  assert.equal(final.installations.length,0)
  assert.ok(final.datasets.some(d=>d.id===dataset))
  console.log('PASS manual creation, deletion, revocation and dataset retention',verify.sha256)
} finally {
  if(child.exitCode===null) {
    stop()
    const timer=setTimeout(()=>child.kill('SIGKILL'),5000)
    await stopped
    clearTimeout(timer)
  }
  rmSync(root,{recursive:true,force:true})
}
