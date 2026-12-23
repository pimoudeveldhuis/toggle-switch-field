const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { test } = require('node:test')
const { runInNewContext } = require('node:vm')
const Vue = require('vue')

function loadFields(post = () => Promise.resolve()) {
  const components = new Map()
  const mixins = { DependentFormField: {}, HandlesValidationErrors: {} }

  runInNewContext(readFileSync(resolve(__dirname, '../dist/js/field.js'), 'utf8'), {
    Vue,
    LaravelNova: mixins,
    Nova: {
      booting: callback => callback({
        component: (name, component) => components.set(name, component),
      }),
      request: () => ({ post }),
      error: error => assert.fail(String(error)),
    },
  })

  return { components, mixins }
}

test('the classic browser bundle registers all fields using Nova exports', () => {
  const { components, mixins } = loadFields()

  assert.deepEqual([...components.keys()], [
    'index-toggle-switch-field',
    'detail-toggle-switch-field',
    'form-toggle-switch-field',
  ])
  for (const component of components.values()) {
    assert.equal(typeof component.render, 'function')
  }
  const form = components.get('form-toggle-switch-field')
  assert.equal(form.mixins[0], mixins.DependentFormField)
  assert.equal(form.mixins[1], mixins.HandlesValidationErrors)
  assert.match(readFileSync(resolve(__dirname, '../dist/css/field.css'), 'utf8'), /input\.custom-color/)
})

test('the built form preserves boolean values when serializing FormData', () => {
  const { components } = loadFields()
  const form = components.get('form-toggle-switch-field')

  for (const [value, expected] of [
    [true, '1'], [1, '1'], ['1', '1'],
    [false, '0'], [0, '0'], ['0', '0'], [null, '0'], [undefined, '0'],
  ]) {
    const context = {
      field: { value: 'original value' },
      currentField: { value },
      fieldAttribute: 'enabled',
      fillIfVisible: (data, attribute, value) => data.append(attribute, value),
    }

    form.methods.setInitialValue.call(context)
    const data = new FormData()
    form.methods.fill.call(context, data)
    assert.equal(data.get('enabled'), expected)
  }
})

test('the built index and detail fields post the selected resource and new value', async () => {
  const requests = []
  const { components } = loadFields((url, data) => {
    requests.push({ url, data })
    return Promise.resolve()
  })

  for (const name of ['index', 'detail']) {
    for (const value of [true, false, 1, 0, '1', '0']) {
      const component = components.get(name + '-toggle-switch-field')
      const context = {
        resource: { id: { value: 42 } },
        resourceName: 'users',
        field: { attribute: 'enabled', value },
      }
      Object.assign(context, component.data.call(context))
      let stopped = false

      component.methods.toggle.call(context, {
        stopPropagation() { stopped = true },
      })

      assert.equal(stopped, true)
      const { url, data } = requests.at(-1)
      assert.equal(url, '/pimoudeveldhuis/toggle-switch-field/update-toggle')
      assert.equal(data.resource_id, 42)
      assert.equal(data.resource_name, 'users')
      assert.equal(data.field_id, 'enabled')
      assert.equal(data.new_value, !Number(value))
    }
  }

  await Promise.resolve()
})
