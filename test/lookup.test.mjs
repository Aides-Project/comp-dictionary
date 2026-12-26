import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { project } from './tools.mjs'
import connector from '../component/connector/dictionary.json' with {type:'json'}
import panel from '../component/views/panel.json' with {type:'json'}
import manifest from '../component/component.json' with {type:'json'}

const runtime = new URL('../component/', import.meta.url)
const op = connector.operations.find(op => op.id === 'lookup')

test('A single trusted Mac reads the selection on demand', () => {
  assert.deepEqual(op.execution, {adapter:'host',version:1,capability:'apple',profile:{id:'apple.dictionary'},action:'read'})
  assert.deepEqual(op.effects, ['read'])
  assert.deepEqual(op.resources, ['apple'])
  assert.deepEqual(op.availability, ['view','agent'])
  assert.equal(manifest.views.find(v => v.id === 'panel').entry, 'views/panel.json')
  const lookup = panel.actions.find(a => a.id === 'lookup')
  assert.equal(lookup.operation, 'lookup')
  assert.deepEqual(lookup.input, {text:'$state.term'})
  assert.ok(panel.layout.some(n => n.type === 'binding'))
  // Result-dependent actions must follow a submission that records the source row.
  assert.ok(panel.layout.some(n => n.type === 'input' && n.id === 'term' && n.required && !n.action))
  assert.ok(panel.layout.some(n => n.type === 'button' && n.action === 'lookup'))
  assert.deepEqual(panel.layout.find(n => n.type === 'result' && n.action === 'lookup').fields,
    ['term','found','definition','truncated'])
  for (const source of panel.dataSources) {
    const read = connector.operations.find(o => o.id === source.operation)
    assert.deepEqual(read.effects, ['read'])
    assert.equal(read.execution.adapter, 'storage')
  }
})

test('Explanation and card transfer are user choices, without a definition or automatic outbound action', () => {
  const skill = manifest.skills.find(s => s.id === 'explain')
  const body = readFileSync(new URL(skill.entry, runtime), 'utf8')
  assert.equal(skill.requires, undefined)
  for (const phrase of ['AI explanation','AI 补充解释','original example','approval']) assert.ok(body.includes(phrase))
  assert.doesNotMatch(JSON.stringify(panel.actions), /definition|flashcards|explain/i)
  assert.equal(connector.operations.some(o => o.effects.includes('outbound') || o.effects.includes('execute')), false)
  assert.equal(connector.operations.some(o => o.execution.reads?.includes('lookup')), false)
})

test('The host rejects widened Apple permissions and older targets', t => {
  const {dir,run} = project(t, runtime)
  const path = join(dir,'component/connector/dictionary.json')
  for (const change of [
    o => o.effects.push('outbound'), o => o.availability.push('automation'),
    o => o.input.properties.targetDeviceID = {type:'string'},
    o => o.execution.profile.id = 'apple.unknown'
  ]) {
    const value = structuredClone(connector)
    change(value.operations.find(o => o.id === 'lookup'))
    writeFileSync(path, JSON.stringify(value))
    assert.match(run(['package'],1).field, /dictionary.json/)
  }
  writeFileSync(path, JSON.stringify(connector))
  writeFileSync(join(dir,'component/component.json'), JSON.stringify({...manifest,minAidesVersion:'0.8.0'}))
  assert.equal(run(['package'],1).code, 'version')
})

test('English fallback, a partial third locale, bounded runtime files and archive verification', t => {
  const {dir,run} = project(t, runtime)
  const info = run(['inspect'])
  assert.deepEqual(info.hostRequirements, {apple:1,chatSummary:1})
  assert.deepEqual(info.chatPages, ['views/panel.json'])
  const {files,locales} = run(['validate'])
  assert.ok(files.every(file => /^(component\.json|connector\/|views\/|skills\/explain\/|locales\/)/.test(file)))
  assert.deepEqual(locales.unused, [])
  for (const locale of ['en','zh-Hans']) assert.deepEqual(locales.coverage[locale].missing, [])
  const built = run(['package'])
  const zip = join('dist',built.filename)
  assert.equal(run(['verify',zip,zip+'.sha256']).sha256, built.sha256)
  writeFileSync(join(dir,'component/locales/fr.json'), JSON.stringify({'component.name':'Dictionnaire'}))
  const partial = run(['locales']).locales.coverage.fr
  assert.equal(partial.translated, 1)
  assert.ok(partial.missing.includes('action.lookup'))
})
