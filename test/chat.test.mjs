import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { project } from './tools.mjs'
import panel from '../component/views/panel.json' with {type:'json'}
import vocabulary from '../component/views/vocabulary.json' with {type:'json'}
import manifest from '../component/component.json' with {type:'json'}
import connector from '../component/connector/dictionary.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}

const runtime = new URL('../component/',import.meta.url)

test('Only a temporary system lookup can appear in Chat, with no card actions or stored entries', () => {
  assert.deepEqual(panel.chat, [{
    mode:'temporary',connector:'dictionary',operation:'lookup',layout:'text',
    fields:['source','term','found','definition','truncated']
  }])
  assert.equal(vocabulary.chat,undefined)
  assert.deepEqual(connector.operations.filter(o => o.availability.includes('agent')).map(o => o.id),['lookup'])
  const lookup = connector.operations.find(o => o.id === 'lookup')
  assert.deepEqual(lookup.output.properties.source.enum,['system'])
  assert.equal(lookup.output.additionalProperties,false)
  assert.equal(manifest.minAidesVersion,'0.8.3')
})

test('The card reuses localized source, missing-result guidance and the plain-text lookup columns', () => {
  const result = panel.layout.find(n => n.type === 'result' && n.action === 'lookup')
  const source = panel.layout.find(n => n.type === 'text' && n.text.endsWith('.credit'))
  for (const locale of [en,zh]) {
    const label = key => locale[key.replace(/^@l10n:/,'')]
    assert.match(label(source.text),/macOS/)
    assert.match(label(source.text),/temporar|临时/)
    assert.match(label(panel.emptyState),/spelling|拼写/)
    assert.match(label(result.columns.definition.label),/plain text|纯文本/)
    assert.equal(label(result.title),locale['ui.source.system'])
    assert.ok(locale['field.source'])
    for (const key of result.fields) assert.ok(label(result.columns[key].label))
  }
})

test('Reject unknown data, View-only operations, executable fields and older hosts before packaging', t => {
  const {dir,run} = project(t,runtime)
  const view = join(dir,'component/views/panel.json')
  for (const [change,code] of [
    [{fields:['definition','history']},'chat'],
    [{operation:'history',fields:['total']},'dependency'],
    [{action:'favorite'},'chat'],
    [{onOpen:'lookup'},'unknownField']
  ]) {
    writeFileSync(view,JSON.stringify({...panel,chat:[{...panel.chat[0],...change}]}))
    assert.equal(run(['package'],1).code,code)
  }
  writeFileSync(view,JSON.stringify(panel))
  writeFileSync(join(dir,'component/component.json'),JSON.stringify({...manifest,minAidesVersion:'0.8.2'}))
  assert.equal(run(['package'],1).code,'version')
})
