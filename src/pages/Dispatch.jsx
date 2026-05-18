import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import toast from 'react-hot-toast'
import { Send, History, Search, Filter } from 'lucide-react'

const PROJECT_COLORS = ['badge-amber','badge-blue','badge-green','badge-purple','badge-teal']
const getProjectColor = (name) => {
  let hash = 0
  for (let c of name) hash = c.charCodeAt(0) + ((hash << 5) - hash)
  return PROJECT_COLORS[Math.abs(hash) % PROJECT_COLORS.length]
}

export default function Dispatch() {
  const { profile } = useAuth()
  const [items, setItems] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [qty, setQty] = useState(1)
  const [project, setProject] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [filterProject, setFilterProject] = useState('')
  const [filterItem, setFilterItem] = useState('')
  const [projects, setProjects] = useState([])

  async function load() {
    const [{ data: inv }, { data: disp }] = await Promise.all([
      supabase.from('inventory').select('id,part_no,description,in_hand,on_floor,categories(name)').order('part_no'),
      supabase.from('dispatches')
        .select('*, inventory(part_no,description,categories(name)), profiles(full_name)')
        .order('dispatched_at', { ascending: false })
        .limit(100),
    ])
    setItems(inv || [])
    setDispatches(disp || [])
    // unique projects
    const projs = [...new Set((disp || []).map(d => d.project_name))].sort()
    setProjects(projs)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const selected = items.find(i => i.id === selectedId)

  async function handleDispatch() {
    if (!selectedId) { toast.error('Item select karo'); return }
    if (!project.trim()) { toast.error('Project name daalo'); return }
    if (!qty || qty < 1) { toast.error('Qty kam az kam 1 honi chahiye'); return }
    if (qty > (selected?.in_hand || 0)) {
      toast.error(`Sirf ${selected?.in_hand} units available hain store mein`); return
    }
    setSaving(true)

    // 1. Insert dispatch record
    const { error: dispErr } = await supabase.from('dispatches').insert({
      inventory_id: selectedId,
      qty: +qty,
      project_name: project.trim(),
      notes: notes.trim() || null,
      dispatched_by: profile?.id,
    })
    if (dispErr) { toast.error(dispErr.message); setSaving(false); return }

    // 2. Update inventory — atomic via RPC
    const { error: rpcErr } = await supabase.rpc('dispatch_item', {
      item_id: selectedId,
      dispatch_qty: +qty
    })
    if (rpcErr) {
      // fallback manual update
      const fresh = items.find(i => i.id === selectedId)
      await supabase.from('inventory').update({
        in_hand: (fresh?.in_hand || 0) - +qty,
        on_floor: (fresh?.on_floor || 0) + +qty,
      }).eq('id', selectedId)
    }

    toast.success(`✓ ${qty} × ${selected?.part_no} → ${project.trim()}`)
    setSelectedId(''); setQty(1); setProject(''); setNotes('')
    setSaving(false)
    load()
  }

  // filtered dispatches
  const filtered = dispatches.filter(d => {
    if (filterProject && d.project_name !== filterProject) return false
    if (filterItem && !`${d.inventory?.part_no} ${d.inventory?.description}`.toLowerCase().includes(filterItem.toLowerCase())) return false
    return true
  })

  // item-level project breakdown: for each item, which projects got it
  const itemProjectMap = {}
  dispatches.forEach(d => {
    const key = d.inventory?.part_no
    if (!key) return
    if (!itemProjectMap[key]) itemProjectMap[key] = { part_no: key, desc: d.inventory?.description, projects: {} }
    if (!itemProjectMap[key].projects[d.project_name]) itemProjectMap[key].projects[d.project_name] = 0
    itemProjectMap[key].projects[d.project_name] += d.qty
  })

  return (
    <div className="p-6">
      <div className="mb-5">
        <h1 className="text-lg font-semibold text-gray-900">Dispatch to Floor</h1>
        <p className="text-sm text-gray-400">Ek item multiple projects mein simultaneously issue ho sakta hai</p>
      </div>

      {/* Issue form */}
      <div className="card p-5 mb-5">
        <h2 className="text-sm font-medium text-gray-700 mb-4 flex items-center gap-2">
          <Send size={15} /> Issue items to floor
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
          <div className="sm:col-span-2">
            <label className="label">Component</label>
            <select className="input" value={selectedId} onChange={e => { setSelectedId(e.target.value); setQty(1) }}>
              <option value="">— item select karo —</option>
              {items.map(i => (
                <option key={i.id} value={i.id} disabled={i.in_hand === 0}>
                  {i.part_no} — {i.description} {i.categories?.name ? `[${i.categories.name}]` : ''} | In Hand: {i.in_hand}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Qty to issue</label>
            <input className="input" type="number" min={1} max={selected?.in_hand || 999}
              value={qty} onChange={e => setQty(+e.target.value)} />
          </div>
          <div>
            <label className="label">Project name</label>
            <input className="input" type="text" placeholder="e.g. MDB-Block-A"
              value={project} onChange={e => setProject(e.target.value)}
              list="project-suggestions" />
            <datalist id="project-suggestions">
              {projects.map(p => <option key={p} value={p} />)}
            </datalist>
          </div>
        </div>
        <div className="flex gap-3 items-end flex-wrap">
          <div className="flex-1 min-w-48">
            <label className="label">Notes (optional)</label>
            <input className="input" type="text" placeholder="Koi remarks…"
              value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
          <button className="btn btn-primary px-6 py-2" onClick={handleDispatch} disabled={saving}>
            {saving ? 'Issuing…' : 'Issue ↗'}
          </button>
        </div>
        {selected && (
          <div className="mt-3 p-3 bg-gray-50 rounded-lg text-xs text-gray-600 flex gap-6 flex-wrap">
            <span>Store mein available: <strong className="text-gray-900">{selected.in_hand}</strong></span>
            <span>Pehle se floor par: <strong className="text-gray-900">{selected.on_floor}</strong></span>
            <span>Issue ke baad balance: <strong className={selected.in_hand - qty < 0 ? 'text-red-600' : 'text-green-700'}>{selected.in_hand - qty}</strong></span>
          </div>
        )}
      </div>

      {/* Item → Project breakdown */}
      {Object.keys(itemProjectMap).length > 0 && (
        <div className="card overflow-hidden mb-5">
          <div className="px-4 py-3 border-b border-gray-100">
            <h2 className="text-sm font-medium text-gray-700">Item-wise project breakdown</h2>
            <p className="text-xs text-gray-400 mt-0.5">Konsa item kis kis project mein gaya hai</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="th">Part No</th>
                  <th className="th">Description</th>
                  <th className="th">Projects (qty per project)</th>
                  <th className="th text-center">Total Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {Object.values(itemProjectMap).map(item => {
                  const total = Object.values(item.projects).reduce((s,v) => s+v, 0)
                  return (
                    <tr key={item.part_no} className="hover:bg-gray-50/70">
                      <td className="td font-mono text-xs font-medium">{item.part_no}</td>
                      <td className="td text-gray-600">{item.desc}</td>
                      <td className="td">
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(item.projects).map(([proj, q]) => (
                            <span key={proj} className={`badge ${getProjectColor(proj)} text-xs`}>
                              {proj}: {q}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="td text-center font-semibold">{total}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dispatch log */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <History size={15} className="text-gray-400" />
              <h2 className="text-sm font-medium text-gray-700">Dispatch log ({filtered.length})</h2>
            </div>
            <div className="flex gap-2 flex-wrap">
              <div className="relative">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input className="input pl-7 py-1 text-xs w-40" placeholder="Search item…"
                  value={filterItem} onChange={e => setFilterItem(e.target.value)} />
              </div>
              <select className="input py-1 text-xs w-40" value={filterProject} onChange={e => setFilterProject(e.target.value)}>
                <option value="">All projects</option>
                {projects.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="th">Date & Time</th>
                <th className="th">Part No</th>
                <th className="th">Description</th>
                <th className="th text-center">Qty Issued</th>
                <th className="th">Project</th>
                <th className="th">Issued by</th>
                <th className="th">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading && <tr><td colSpan={7} className="td text-center text-gray-400 py-8">Loading…</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan={7} className="td text-center text-gray-400 py-8">Koi dispatch nahi mila</td></tr>}
              {filtered.map(d => (
                <tr key={d.id} className="hover:bg-gray-50/70">
                  <td className="td text-xs text-gray-400">
                    <div>{new Date(d.dispatched_at).toLocaleDateString('en-PK')}</div>
                    <div>{new Date(d.dispatched_at).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}</div>
                  </td>
                  <td className="td font-mono text-xs font-medium text-gray-800">{d.inventory?.part_no}</td>
                  <td className="td text-gray-600 max-w-xs truncate">{d.inventory?.description}</td>
                  <td className="td text-center font-semibold text-gray-900">{d.qty}</td>
                  <td className="td">
                    <span className={`badge ${getProjectColor(d.project_name)}`}>{d.project_name}</span>
                  </td>
                  <td className="td text-xs text-gray-500">{d.profiles?.full_name || '—'}</td>
                  <td className="td text-xs text-gray-400">{d.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
