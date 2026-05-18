import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { Plus, Pencil, Trash2, X, ChevronDown, ChevronRight, List } from 'lucide-react'

const FIELD_TYPES = ['text', 'number', 'date', 'dropdown', 'boolean', 'file']
const CAT_COLORS = ['blue', 'green', 'amber', 'purple', 'gray', 'teal', 'coral', 'pink']
const COLOR_STYLES = { blue:'bg-blue-50 text-blue-700', green:'bg-green-50 text-green-700', amber:'bg-amber-50 text-amber-700', purple:'bg-purple-50 text-purple-700', gray:'bg-gray-100 text-gray-600', teal:'bg-teal-50 text-teal-700', coral:'bg-orange-50 text-orange-700', pink:'bg-pink-50 text-pink-700' }

function CatModal({ cat, onClose, onSaved }) {
  const [form, setForm] = useState(cat || { name: '', description: '', color: 'blue' })
  const [saving, setSaving] = useState(false)
  async function save() {
    setSaving(true)
    let error
    if (cat?.id) ({ error } = await supabase.from('categories').update(form).eq('id', cat.id))
    else ({ error } = await supabase.from('categories').insert(form))
    setSaving(false)
    if (error) { toast.error(error.message); return }
    toast.success(cat?.id ? 'Category updated' : 'Category added')
    onSaved()
  }
  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold">{cat?.id ? 'Edit' : 'Add'} category</h2>
          <button onClick={onClose}><X size={16} className="text-gray-400" /></button>
        </div>
        <div className="p-5 space-y-3">
          <div><label className="label">Name</label><input className="input" value={form.name} onChange={e => setForm(f=>({...f,name:e.target.value}))} placeholder="MCB" /></div>
          <div><label className="label">Description</label><input className="input" value={form.description||''} onChange={e => setForm(f=>({...f,description:e.target.value}))} placeholder="Miniature Circuit Breaker" /></div>
          <div>
            <label className="label">Color</label>
            <div className="flex gap-2 flex-wrap mt-1">
              {CAT_COLORS.map(c => (
                <button key={c} onClick={() => setForm(f=>({...f,color:c}))}
                  className={`w-7 h-7 rounded-full border-2 ${COLOR_STYLES[c]} ${form.color===c?'border-gray-800':'border-transparent'}`} title={c} />
              ))}
            </div>
          </div>
        </div>
        <div className="px-5 py-3 border-t border-gray-100 flex justify-end gap-2">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>{saving?'Saving…':'Save'}</button>
        </div>
      </div>
    </div>
  )
}

function FieldModal({ field, categoryId, onClose, onSaved }) {
  const [form, setForm] = useState(field || { field_name:'', field_type:'text', is_required:false, dropdown_options:null })
  const [opts, setOpts] = useState((field?.dropdown_options||[]).join('\n'))
  const [saving, setSaving] = useState(false)
  async function save() {
    setSaving(true)
    const payload = { ...form, category_id: categoryId, dropdown_options: form.field_type==='dropdown' ? opts.split('\n').map(s=>s.trim()).filter(Boolean) : null }
    let error
    if (field?.id) ({ error } = await supabase.from('custom_fields').update(payload).eq('id', field.id))
    else ({ error } = await supabase.from('custom_fields').insert(payload))
    setSaving(false)
    if (error) { toast.error(error.message); return }
    toast.success('Field saved')
    onSaved()
  }
  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold">{field?.id?'Edit':'Add'} custom field</h2>
          <button onClick={onClose}><X size={16} className="text-gray-400" /></button>
        </div>
        <div className="p-5 space-y-3">
          <div><label className="label">Field name</label><input className="input" value={form.field_name} onChange={e=>setForm(f=>({...f,field_name:e.target.value}))} placeholder="Brand / Make" /></div>
          <div>
            <label className="label">Field type</label>
            <select className="input" value={form.field_type} onChange={e=>setForm(f=>({...f,field_type:e.target.value}))}>
              {FIELD_TYPES.map(t=><option key={t}>{t}</option>)}
            </select>
          </div>
          {form.field_type==='dropdown' && (
            <div><label className="label">Options (one per line)</label><textarea className="input h-24 resize-none" value={opts} onChange={e=>setOpts(e.target.value)} placeholder={"Option A\nOption B\nOption C"} /></div>
          )}
          <div className="flex items-center gap-2">
            <input type="checkbox" id="req" checked={form.is_required} onChange={e=>setForm(f=>({...f,is_required:e.target.checked}))} />
            <label htmlFor="req" className="text-sm text-gray-600">Required field</label>
          </div>
        </div>
        <div className="px-5 py-3 border-t border-gray-100 flex justify-end gap-2">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>{saving?'Saving…':'Save'}</button>
        </div>
      </div>
    </div>
  )
}

export default function Categories() {
  const [categories, setCategories] = useState([])
  const [fields, setFields] = useState({})
  const [expanded, setExpanded] = useState(null)
  const [catModal, setCatModal] = useState(null)
  const [fieldModal, setFieldModal] = useState(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    const { data: cats } = await supabase.from('categories').select('*').order('name')
    setCategories(cats || [])
    setLoading(false)
  }
  async function loadFields(catId) {
    const { data } = await supabase.from('custom_fields').select('*').eq('category_id', catId).order('sort_order')
    setFields(f => ({ ...f, [catId]: data || [] }))
  }
  useEffect(() => { load() }, [])

  async function deleteCat(id) {
    if (!confirm('Delete this category? Items in this category will be uncategorized.')) return
    await supabase.from('categories').delete().eq('id', id)
    toast.success('Category deleted'); load()
  }
  async function deleteField(id, catId) {
    await supabase.from('custom_fields').delete().eq('id', id)
    toast.success('Field deleted'); loadFields(catId)
  }

  function toggleExpand(id) {
    if (expanded === id) { setExpanded(null); return }
    setExpanded(id); loadFields(id)
  }

  return (
    <div className="p-6">
      {catModal !== undefined && catModal !== null && (
        <CatModal cat={catModal} onClose={() => setCatModal(null)} onSaved={() => { setCatModal(null); load() }} />
      )}
      {fieldModal && (
        <FieldModal field={fieldModal.field} categoryId={fieldModal.catId} onClose={() => setFieldModal(null)} onSaved={() => { setFieldModal(null); loadFields(fieldModal.catId) }} />
      )}

      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Categories & Custom Fields</h1>
          <p className="text-sm text-gray-400">Define item categories and their specific fields</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCatModal({})}><Plus size={14} /> Add category</button>
      </div>

      <div className="space-y-2">
        {loading && <p className="text-sm text-gray-400">Loading…</p>}
        {categories.map(cat => (
          <div key={cat.id} className="card overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 cursor-pointer" onClick={() => toggleExpand(cat.id)}>
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${COLOR_STYLES[cat.color] || COLOR_STYLES.gray}`}>
                {cat.name.slice(0,2)}
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium text-gray-900">{cat.name}</div>
                <div className="text-xs text-gray-400">{cat.description || ''}</div>
              </div>
              <div className="flex items-center gap-2">
                <button className="btn btn-sm" onClick={e => { e.stopPropagation(); setCatModal(cat) }}><Pencil size={12} /></button>
                <button className="btn btn-sm btn-danger" onClick={e => { e.stopPropagation(); deleteCat(cat.id) }}><Trash2 size={12} /></button>
                {expanded === cat.id ? <ChevronDown size={15} className="text-gray-400" /> : <ChevronRight size={15} className="text-gray-400" />}
              </div>
            </div>

            {expanded === cat.id && (
              <div className="border-t border-gray-100 px-4 py-3 bg-gray-50/50">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-gray-500 flex items-center gap-1"><List size={12} /> Custom fields</span>
                  <button className="btn btn-sm" onClick={() => setFieldModal({ catId: cat.id, field: null })}><Plus size={12} /> Add field</button>
                </div>
                {(fields[cat.id] || []).length === 0 && <p className="text-xs text-gray-400 py-2">No custom fields yet — click "Add field" to start.</p>}
                <div className="space-y-1.5">
                  {(fields[cat.id] || []).map(f => (
                    <div key={f.id} className="flex items-center gap-3 bg-white rounded-lg px-3 py-2 border border-gray-100">
                      <div className="flex-1">
                        <span className="text-sm text-gray-800">{f.field_name}</span>
                        {f.is_required && <span className="text-red-500 ml-0.5 text-xs">*</span>}
                      </div>
                      <span className="badge badge-gray capitalize text-xs">{f.field_type}</span>
                      {f.field_type === 'dropdown' && <span className="text-xs text-gray-400">{(f.dropdown_options||[]).length} options</span>}
                      <button className="btn btn-sm" onClick={() => setFieldModal({ catId: cat.id, field: f })}><Pencil size={11} /></button>
                      <button className="btn btn-sm btn-danger" onClick={() => deleteField(f.id, cat.id)}><Trash2 size={11} /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
