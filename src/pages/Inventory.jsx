import { useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import toast from 'react-hot-toast'
import { Plus, Upload, Download, Search, X, Pencil, Trash2 } from 'lucide-react'
import * as XLSX from 'xlsx'

const STATUS = (item) => {
  if (item.in_hand === 0) return { label: 'Out of stock', cls: 'badge-red' }
  if (item.in_hand <= (item.min_threshold || 5)) return { label: 'Low stock', cls: 'badge-amber' }
  return { label: 'OK', cls: 'badge-green' }
}

const CAT_COLORS = {
  blue: 'badge-blue', green: 'badge-green', amber: 'badge-amber',
  purple: 'badge-purple', gray: 'badge-gray', teal: 'badge-teal',
  coral: 'bg-orange-50 text-orange-700', pink: 'bg-pink-50 text-pink-700'
}

const PROJECT_COLORS = ['badge-amber','badge-blue','badge-green','badge-purple','badge-teal']
const getProjectColor = (name) => {
  let hash = 0
  for (let c of name) hash = c.charCodeAt(0) + ((hash << 5) - hash)
  return PROJECT_COLORS[Math.abs(hash) % PROJECT_COLORS.length]
}

function ItemModal({ item, categories, onClose, onSaved }) {
  const { profile } = useAuth()
  const [form, setForm] = useState(item?.id ? { ...item } : {
    part_no: '', description: '', category_id: '', source: '',
    total_qty: 0, in_hand: 0, on_floor: 0, min_threshold: 5
  })
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!form.part_no?.trim()) { toast.error('Part No zaroor daalo'); return }
    if (!form.description?.trim()) { toast.error('Description zaroor daalo'); return }
    setSaving(true)
    const payload = {
      part_no: form.part_no.trim(),
      description: form.description.trim(),
      category_id: form.category_id || null,
      source: form.source || null,
      total_qty: +form.total_qty || 0,
      in_hand: +form.in_hand || 0,
      on_floor: +form.on_floor || 0,
      min_threshold: +form.min_threshold || 5,
      created_by: profile?.id
    }
    let error
    if (item?.id) {
      ({ error } = await supabase.from('inventory').update(payload).eq('id', item.id))
    } else {
      ({ error } = await supabase.from('inventory').insert(payload))
    }
    setSaving(false)
    if (error) { toast.error(error.message); return }
    toast.success(item?.id ? 'Item update ho gaya' : 'Item add ho gaya')
    onSaved()
  }

  const F = (field, label, type = 'text', placeholder = '') => (
    <div>
      <label className="label">{label}</label>
      <input className="input" type={type} placeholder={placeholder}
        value={form[field] ?? ''} onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))} />
    </div>
  )

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white">
          <h2 className="text-sm font-semibold">{item?.id ? 'Item edit karo' : 'Naya item add karo'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
        </div>
        <div className="p-5 grid grid-cols-2 gap-3">
          {F('part_no', 'Part No. *', 'text', 'MCB-001')}
          <div>
            <label className="label">Category</label>
            <select className="input" value={form.category_id || ''} onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}>
              <option value="">— select karo —</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="col-span-2">{F('description', 'Description *', 'text', 'MCB 63A 3 Pole')}</div>
          {F('source', 'Source / Supplier', 'text', 'Local Market / Import')}
          {F('min_threshold', 'Low stock alert threshold', 'number')}
          {F('total_qty', 'Total qty received', 'number')}
          {F('in_hand', 'In hand (store balance)', 'number')}
          {F('on_floor', 'On floor (already issued)', 'number')}
        </div>
        <div className="px-5 py-3 border-t border-gray-100 flex justify-end gap-2 sticky bottom-0 bg-white">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save item'}
          </button>
        </div>
      </div>
    </div>
  )
}

// Per-item project breakdown modal
function ProjectBreakdownModal({ item, onClose }) {
  const [dispatches, setDispatches] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.from('dispatches')
      .select('*, profiles(full_name)')
      .eq('inventory_id', item.id)
      .order('dispatched_at', { ascending: false })
      .then(({ data }) => { setDispatches(data || []); setLoading(false) })
  }, [item.id])

  // group by project
  const byProject = {}
  dispatches.forEach(d => {
    if (!byProject[d.project_name]) byProject[d.project_name] = { total: 0, entries: [] }
    byProject[d.project_name].total += d.qty
    byProject[d.project_name].entries.push(d)
  })

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white">
          <div>
            <h2 className="text-sm font-semibold">{item.part_no} — Project breakdown</h2>
            <p className="text-xs text-gray-400">Total on floor: {item.on_floor} | In hand: {item.in_hand}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
        </div>
        <div className="p-5">
          {loading && <p className="text-sm text-gray-400">Loading…</p>}
          {!loading && Object.keys(byProject).length === 0 && (
            <p className="text-sm text-gray-400">Is item ki koi dispatch nahi hui abhi tak</p>
          )}
          {Object.entries(byProject).map(([proj, data]) => (
            <div key={proj} className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className={`badge ${getProjectColor(proj)} text-sm px-3 py-1`}>{proj}</span>
                <span className="text-sm font-semibold text-gray-700">Total: {data.total} units</span>
              </div>
              <div className="bg-gray-50 rounded-lg overflow-hidden">
                {data.entries.map(e => (
                  <div key={e.id} className="flex justify-between items-center px-3 py-2 border-b border-gray-100 last:border-0 text-xs">
                    <span className="text-gray-500">{new Date(e.dispatched_at).toLocaleDateString('en-PK')}</span>
                    <span className="font-medium text-gray-800">×{e.qty}</span>
                    <span className="text-gray-400">{e.profiles?.full_name || '—'}</span>
                    <span className="text-gray-400">{e.notes || ''}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Inventory() {
  const { can } = useAuth()
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [filterCat, setFilterCat] = useState('')
  const [filterSrc, setFilterSrc] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [modal, setModal] = useState(null)
  const [breakdownItem, setBreakdownItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const fileRef = useRef()

  async function load() {
    const { data } = await supabase.from('inventory')
      .select('*, categories(name,color)')
      .order('part_no')
    setItems(data || [])
    setLoading(false)
  }

  async function loadCats() {
    const { data } = await supabase.from('categories').select('*').order('name')
    setCategories(data || [])
  }

  useEffect(() => { load(); loadCats() }, [])

  async function deleteItem(id) {
    if (!confirm('Is item ko delete karna chahte ho?')) return
    const { error } = await supabase.from('inventory').delete().eq('id', id)
    if (error) { toast.error(error.message); return }
    toast.success('Item delete ho gaya')
    load()
  }

  async function handleImport(e) {
    const file = e.target.files[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = async ev => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' })
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
        const catMap = {}
        categories.forEach(c => { catMap[c.name.toLowerCase()] = c.id })

        const records = rows.map(r => ({
          part_no: String(r['Part No'] || r['PartNo'] || r['part_no'] || '').trim(),
          description: String(r['Description'] || r['description'] || r['Desc'] || '').trim(),
          category_id: catMap[String(r['Category'] || r['category'] || '').toLowerCase()] || null,
          source: String(r['Source'] || r['source'] || r['Supplier'] || '').trim() || null,
          total_qty: parseInt(r['Total Qty'] || r['total_qty'] || r['Total'] || 0) || 0,
          in_hand: parseInt(r['In Hand'] || r['in_hand'] || r['InHand'] || r['Balance'] || 0) || 0,
          on_floor: parseInt(r['On Floor'] || r['on_floor'] || r['OnFloor'] || 0) || 0,
          min_threshold: parseInt(r['Min Threshold'] || r['min_threshold'] || 5) || 5,
        })).filter(r => r.part_no && r.description)

        if (records.length === 0) { toast.error('Koi valid data nahi mila — columns check karo'); return }

        const { error } = await supabase.from('inventory').upsert(records, { onConflict: 'part_no' })
        if (error) { toast.error(error.message); return }
        toast.success(`${records.length} items import ho gaye`)
        load()
      } catch (err) {
        toast.error('File read karne mein error: ' + err.message)
      }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }

  function exportExcel() {
    const rows = items.map(i => ({
      'Part No': i.part_no,
      'Description': i.description,
      'Category': i.categories?.name || '',
      'Source': i.source || '',
      'Total Qty': i.total_qty,
      'In Hand': i.in_hand,
      'On Floor': i.on_floor,
      'Min Threshold': i.min_threshold || 5,
      'Status': STATUS(i).label,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Inventory')
    XLSX.writeFile(wb, 'StoreIQ_Inventory.xlsx')
  }

  const sources = [...new Set(items.map(i => i.source).filter(Boolean))].sort()

  const filtered = items.filter(i => {
    if (search && !`${i.part_no} ${i.description} ${i.source || ''}`.toLowerCase().includes(search.toLowerCase())) return false
    if (filterCat && i.category_id !== filterCat) return false
    if (filterSrc && i.source !== filterSrc) return false
    if (filterStatus === 'low' && i.in_hand > (i.min_threshold || 5)) return false
    if (filterStatus === 'out' && i.in_hand !== 0) return false
    if (filterStatus === 'ok' && (i.in_hand === 0 || i.in_hand <= (i.min_threshold || 5))) return false
    return true
  })

  return (
    <div className="p-6">
      {modal !== null && (
        <ItemModal item={modal} categories={categories} onClose={() => setModal(null)}
          onSaved={() => { setModal(null); load() }} />
      )}
      {breakdownItem && (
        <ProjectBreakdownModal item={breakdownItem} onClose={() => setBreakdownItem(null)} />
      )}

      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Inventory</h1>
          <p className="text-sm text-gray-400">{items.length} items · {filtered.length} filtered</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {can('inventory', 'add') && (
            <>
              <input type="file" ref={fileRef} accept=".xlsx,.xls,.csv" onChange={handleImport} className="hidden" />
              <button className="btn" onClick={() => fileRef.current.click()}><Upload size={14} /> Import Excel</button>
            </>
          )}
          <button className="btn" onClick={exportExcel}><Download size={14} /> Export</button>
          {can('inventory', 'add') && (
            <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={14} /> Add item</button>
          )}
        </div>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-40 max-w-64">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="input pl-8" placeholder="Part no / description search…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto" value={filterCat} onChange={e => setFilterCat(e.target.value)}>
          <option value="">All categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input w-auto" value={filterSrc} onChange={e => setFilterSrc(e.target.value)}>
          <option value="">All sources</option>
          {sources.map(s => <option key={s}>{s}</option>)}
        </select>
        <select className="input w-auto" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All status</option>
          <option value="ok">OK</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="th">Part No.</th>
                <th className="th">Description</th>
                <th className="th">Category</th>
                <th className="th">Source</th>
                <th className="th text-center">Total</th>
                <th className="th text-center">In Hand</th>
                <th className="th text-center">On Floor</th>
                <th className="th">Projects</th>
                <th className="th">Status</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading && <tr><td colSpan={10} className="td text-center text-gray-400 py-10">Loading…</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan={10} className="td text-center text-gray-400 py-10">Koi item nahi mila</td></tr>}
              {filtered.map(item => {
                const st = STATUS(item)
                const catColor = CAT_COLORS[item.categories?.color] || 'badge-gray'
                return (
                  <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="td font-mono text-xs font-semibold text-gray-800">{item.part_no}</td>
                    <td className="td max-w-xs">
                      <div className="truncate">{item.description}</div>
                    </td>
                    <td className="td">
                      <span className={`badge ${catColor}`}>{item.categories?.name || '—'}</span>
                    </td>
                    <td className="td text-gray-500 text-xs">{item.source || '—'}</td>
                    <td className="td text-center font-medium">{item.total_qty}</td>
                    <td className={`td text-center font-semibold ${item.in_hand === 0 ? 'text-red-600' : item.in_hand <= (item.min_threshold || 5) ? 'text-amber-600' : 'text-gray-800'}`}>
                      {item.in_hand}
                    </td>
                    <td className="td text-center text-gray-500">{item.on_floor}</td>
                    <td className="td">
                      {item.on_floor > 0 ? (
                        <button className="text-xs text-brand-600 hover:underline" onClick={() => setBreakdownItem(item)}>
                          View projects →
                        </button>
                      ) : (
                        <span className="text-xs text-gray-300">—</span>
                      )}
                    </td>
                    <td className="td"><span className={`badge ${st.cls}`}>{st.label}</span></td>
                    <td className="td">
                      <div className="flex gap-1">
                        {can('inventory', 'edit') && (
                          <button className="btn btn-sm" onClick={() => setModal(item)}><Pencil size={11} /></button>
                        )}
                        {can('inventory', 'delete') && (
                          <button className="btn btn-sm btn-danger" onClick={() => deleteItem(item.id)}><Trash2 size={11} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
