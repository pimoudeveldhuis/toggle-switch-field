import '../css/field.css'
import IndexField from './components/IndexField.vue'
import DetailField from './components/DetailField.vue'
import FormField from './components/FormField.vue'

Nova.booting((app, store) => {
  app.component('index-toggle-switch-field', IndexField)
  app.component('detail-toggle-switch-field', DetailField)
  app.component('form-toggle-switch-field', FormField)
})
