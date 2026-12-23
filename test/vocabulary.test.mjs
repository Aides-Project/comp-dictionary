import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import connector from '../component/connector/dictionary.json' with {type:'json'}
import panel from '../component/views/panel.json' with {type:'json'}
import vocabulary from '../component/views/vocabulary.json' with {type:'json'}

test('Favorite values use the component language in personal search results', () => {
  const table = vocabulary.layout.find(n=>n.type==='list')
  assert.ok(table.fields.includes('favorite'))
  for (const [code,yes,no] of [['en','Yes','No'],['zh-Hans','是','否']]) {
    const labels = JSON.parse(readFileSync(new URL('../component/locales/'+code+'.json',import.meta.url),'utf8'))
    assert.equal(labels['ui.bool.true'],yes)
    assert.equal(labels['ui.bool.false'],no)
  }
})

function script(id) {
  const {execution} = connector.operations.find(op => op.id === id)
  const source = readFileSync(new URL('../component/'+execution.script,import.meta.url),'utf8')
  return (input,sdk) => structuredClone(runInNewContext(source+'\nmain(input,sdk)', {input,sdk}, {timeout:500}))
}

test('History is explicit, bounded, deduplicated and revision checked', () => {
  const prepare = script('prepare')
  const terms = Array.from({length:20},(_,i) => 'word '+i)
  const history = [{id:'recent',terms:terms.join('\n'),version:9}]
  assert.deepEqual(prepare({term:' 风筝 ',history:[],revision:0}),{records:[{id:'recent',terms:'风筝'}],revision:0})
  assert.deepEqual(prepare({term:'word 10',history,revision:16}),{
    records:[{...history[0],terms:['word 10',...terms.filter(x=>x!=='word 10')].join('\n')}],revision:16
  })
  const next = prepare({term:'📖'.repeat(128),history,revision:17})
  assert.deepEqual(next.records[0].terms.split('\n'),['📖'.repeat(128),...terms.slice(0,-1)])
  for (const term of ['  ','two\nlines','a\u0000b','a\u2028b','📖'.repeat(129)]) {
    assert.throws(()=>prepare({term,history,revision:17}),/Invalid term/)
  }
  assert.equal(history[0].terms,terms.join('\n'))
})

test('Saving a favorite never copies a definition. Clearing history cannot remove vocabulary.', () => {
  const actions = Object.fromEntries(panel.actions.map(a=>[a.id,a.input]))
  assert.deepEqual(actions.favorite.records,[{id:'$new.id',term:'$result.term',favorite:true,meaning:'',example:'',note:''}])
  assert.deepEqual(actions.prepare,{term:'$result.term',revision:'$data.recent.revision',history:'$data.recent.items'})
  assert.deepEqual(actions.remember,{revision:'$result.revision',records:'$result.records'})
  assert.deepEqual(actions.clear,{id:'$row.id',version:'$row.version',revision:'$data.recent.revision'})
  const clear = connector.operations.find(op=>op.id==='clear')
  assert.equal(clear.execution.collection,'history')
  assert.deepEqual(clear.input.properties.id.enum,['recent'])
  for(const op of connector.operations.filter(o=>o.id!=='lookup')) {
    assert.ok(op.availability.every(c=>['script','view'].includes(c)))
    assert.doesNotMatch(JSON.stringify(op),/"definition"/)
  }
})

test('Personal search filters before paging and never invokes Apple lookup', () => {
  const entries = script('entries')
  const sdk = {storage:{query:(id,args)=>({id,args})}}
  assert.deepEqual(entries({term:'',page:1,favorites:false},sdk),
    {id:'list',args:{offset:0,limit:25,sort:'term'}})
  assert.deepEqual(entries({term:' 咖啡 ',page:3,favorites:true},sdk),
    {id:'list',args:{offset:50,limit:25,sort:'term',filter:{favorite:true},where:[{field:'term',op:'contains',value:'咖啡'}]}})
  assert.deepEqual(connector.operations.find(op=>op.id==='entries').execution.reads,['list'])
  assert.equal(vocabulary.dataSources.length,1)
  assert.equal(vocabulary.dataSources[0].operation,'entries')
  assert.deepEqual(vocabulary.actions.map(a=>a.operation),['add','edit','remove'])
})

test('Edits retain the exact row identity, version and observed dataset revision', () => {
  const table=vocabulary.layout.find(n=>n.type==='list')
  const {records,revision}=vocabulary.actions.find(a=>a.id==='edit').input
  assert.equal(revision,'$data.entries.revision')
  assert.equal(records[0].version,'$row.version')
  assert.equal(records[0].id,'$row.id')
  for(const field of ['meaning','term','note','example','favorite']) {
    const control = table.children.find(c=>c.initialField===field)
    assert.equal(records[0][field],'$state.'+control.id)
    if(field==='favorite') assert.equal(control.type,'toggle')
  }
})
