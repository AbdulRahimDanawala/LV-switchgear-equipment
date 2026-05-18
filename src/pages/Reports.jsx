import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import * as XLSX from 'xlsx'
import { Download, Package, Forklift, Building2, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react'

const PROJECT_COLORS = ['badge-amber','badge-blue','badge-green','badge-purple','badge-teal']
const getProjectColor = (name) => {
  let hash = 0
  for (let c of name) hash = c.charCodeAt(0) + ((hash << 5) - hash)
  return PROJECT_COLORS[Math.abs(hash) % PROJECT_COLORS.length]
}

function exportSheet(rows, name) {
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, name)
  XLSX.writeFile(wb, `StoreIQ_${name}.xlsx`)
}

export default function Reports() {
  const [inventory, setInventory] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [active, setActive] = useState('stock')
  const [expandedProject, setExpandedProject] = useState(null)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  useEffect(() => {
    async function load() {
      const [{ data: inv }, { data: disp }] = await Promise.all([
        supabase.from('inventory').select('*, categories(name,color)').order('part_no'),
        supabase.from('dispatches')
          .select('*, inventory(part_no,description,categories(name)), profiles(full_name)')
          .order('dispatched_at', { ascending: false }),
      ])
      setInventory(inv || [])
      setDispatches(disp || [])
      setLoading(false)
    }
    load()
  }, [])

  // date filtered dispatches
  const filteredDisp = dispatches.filter(d => {
    if (dateFrom && new Date(d.dispatched_at) < new Date(dateFrom)) return false
    if (dateTo && new Date(d.dispatched_at) > new Date(dateTo + 'T23:59:59')) return false
    return true
  })

  // project map — one item can be in multiple projects
  const projectMap = {}
  filteredDisp.forEach(d => {
    if (!projectMap[d.project_name]) {
      projectMap[d.project_name] = { name: d.project_name, totalQty: 0, skus: new Set(), lastDate: d.dispatched_at, items: {} }
    }
    projectMap[d.project_name].totalQty += d.qty
    projectMap[d.project_name].skus.add(d.inventory?.part_no)
    if (d.dispatched_at > projectMap[d.project_name].lastDate) projectMap[d.project_name].lastDate = d.dispatched_at
    const key = d.inventory?.part_no
    if (key) {
      if (!projectMap[d.project_name].items[key]) {
        projectMap[d.project_name].items[key] = { part_no: key, desc: d.inventory?.description, totalQty: 0, entries: [] }
      }
      projectMap[d.project_name].items[key].totalQty += d.qty
      projectMap[d.project_name].items[key].entries.push(d)
    }
  })
  const projects = Object.values(projectMap).sort((a, b) => new Date(b.lastDate) - new Date(a.lastDate))

  // item → projects cross map
  const itemProjectMap = {}
  filteredDisp.forEach(d => {
    const key = d.inventory?.part_no
    if (!key) return
    if (!itemProjectMap[key]) itemProjectMap[key] = { part_no: key, desc: d.inventory?.description, projects: {} }
    if (!itemProjectMap[key].projects[d.project_name]) itemProjectMap[key].projects[d.project_name] = 0
    itemProjectMap[key].projects[d.project_name] += d.qty
  })

  const lowStock = inventory.filter(i => i.in_hand <= (i.min_threshold || 5))

  function exportStock() {
    exportSheet(inventory.map(i => ({
      'Part No': i.part_no, 'Description': i.description,
      'Category': i.categories?.name || '', 'Source': i.source || '',
      'Total Qty': i.total_qty, 'In Hand': i.in_hand, 'On Floor': i.on_floor,
      'Status': i.in_hand === 0 ? 'Out of stock' : i.in_hand <= (i.min_threshold || 5) ? 'Low stock' : 'OK'
    })), 'Stock_Summary')
  }

  function exportDispatch() {
    exportSheet(filteredDisp.map(d => ({
      'Date': new Date(d.dispatched_at).toLocaleDateString(),
      'Time': new Date(d.dispatched_at).toLocaleTimeString(),
      'Part No': d.inventory?.part_no, 'Description': d.inventory?.description,
      'Category': d.inventory?.categories?.name || '',
      'Qty Issued': d.qty, 'Project': d.project_name,
      'Issued By': d.profiles?.full_name || '', 'Notes': d.notes || ''
    })), 'Dispatch_History')
  }

  function exportProject() {
    const rows = []
    projects.forEach(p => {
      Object.values(p.items).forEach(item => {
        rows.push({
          'Project': p.name, 'Part No': item.part_no,
          'Description': item.desc, 'Total Qty': item.totalQty,
          'Last Dispatch': new Date(p.lastDate).toLocaleDateString()
        })
      })
    })
    exportSheet(rows, 'Project_Report')
  }

  function exportLowStock() {
    exportSheet(lowStock.map(i => ({
      'Part No': i.part_no, 'Description': i.description,
      'Category': i.categories?.name || '', 'In Hand': i.in_hand,
      'Threshold': i.min_threshold || 5, 'Status': i.in_hand === 0 ? 'Out of stock' : 'Low stock'
    })), 'Low_Stock')
  }

  const tabs = [
    { id: 'stock', label: 'Stock Summary', icon: Package },
    { id: 'dispatch', label: 'Dispatch History', icon: Forklift },
    { id: 'project', label: 'Project-wise', icon: Building2 },
    { id: 'low', label: 'Low Stock', icon: AlertTriangle },
  ]

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Reports</h1>
          <p className="text-sm text-gray-400">Store data dekho aur export karo</p>
        </div>
      </div>

      <div className="flex gap-1 mb-5 border-b border-gray-100 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActive(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm border-b-2 transition-colors -mb-px whitespace-nowrap ${
              active === t.id ? 'border-brand-500 text-brand-600 font-medium' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}>
            <t.icon size={14} />{t.label}
          </button>
        ))}
      </div>

      {/* Date filter for dispatch & project tabs */}
      {(active === 'dispatch' || active === 'project') && (
        <div className="flex gap-3 mb-4 flex-wrap items-center">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span>From:</span>
            <input type="date" className="input py-1 text-xs w-36" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span>To:</span>
            <input type="date" className="input py-1 text-xs w-36" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          </div>
          {(dateFrom || dateTo) && (
            <button className="btn btn-sm" onClick={() => { setDateFrom(''); setDateTo('') }}>Clear filter</button>
          )}
          <span className="text-xs text-gray-400">{filteredDisp.length} entries</span>
        </div>
      )}

      {loading && <p className="text-sm text-gray-400 py-8">Loading…</p>}

      {/* STOCK SUMMARY */}
      {!loading && active === 'stock' && (
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center">
            <span className="text-sm font-medium">Stock summary — {inventory.length} items</span>
            <button className="btn btn-sm" onClick={exportStock}><Download size={12} /> Export</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="th">Part No</th>
                  <th className="th">Description</th>
                  <th className="th">Category</th>
                  <th className="th">Source</th>
                  <th className="th text-center">Total</th>
                  <th className="th text-center">In Hand</th>
                  <th className="th text-center">On Floor</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {inventory.map(i => (
                  <tr key={i.id} className="hover:bg-gray-50/70">
                    <td className="td font-mono text-xs font-medium">{i.part_no}</td>
                    <td className="td">{i.description}</td>
                    <td className="td">{i.categories?.name || '—'}</td>
                    <td className="td text-gray-400">{i.source || '—'}</td>
                    <td className="td text-center">{i.total_qty}</td>
                    <td className={`td text-center font-semibold ${i.in_hand === 0 ? 'text-red-600' : i.in_hand <= (i.min_threshold||5) ? 'text-amber-600' : ''}`}>{i.in_hand}</td>
                    <td className="td text-center text-gray-500">{i.on_floor}</td>
                    <td className="td">
                      {i.in_hand === 0
                        ? <span className="badge badge-red">Out</span>
                        : i.in_hand <= (i.min_threshold||5)
                          ? <span className="badge badge-amber">Low</span>
                          : <span className="badge badge-green">OK</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DISPATCH HISTORY */}
      {!loading && active === 'dispatch' && (
        <div className="space-y-4">
          {/* Item → multi project cross view */}
          {Object.keys(itemProjectMap).length > 0 && (
            <div className="card overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100">
                <h3 className="text-sm font-medium text-gray-700">Item → Project cross view</h3>
                <p className="text-xs text-gray-400 mt-0.5">Ek item kitne projects mein aur kitni qty mein gaya</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="th">Part No</th>
                      <th className="th">Description</th>
                      <th className="th">Projects breakdown</th>
                      <th className="th text-center">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {Object.values(itemProjectMap).map(item => {
                      const total = Object.values(item.projects).reduce((s, v) => s + v, 0)
                      return (
                        <tr key={item.part_no} className="hover:bg-gray-50/70">
                          <td className="td font-mono text-xs font-medium">{item.part_no}</td>
                          <td className="td text-gray-600">{item.desc}</td>
                          <td className="td">
                            <div className="flex flex-wrap gap-1.5">
                              {Object.entries(item.projects).map(([proj, q]) => (
                                <span key={proj} className={`badge ${getProjectColor(proj)}`}>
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

          <div className="card overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center">
              <span className="text-sm font-medium">Full dispatch log — {filteredDisp.length} entries</span>
              <button className="btn btn-sm" onClick={exportDispatch}><Download size={12} /> Export</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="th">Date</th>
                    <th className="th">Part No</th>
                    <th className="th">Description</th>
                    <th className="th text-center">Qty</th>
                    <th className="th">Project</th>
                    <th className="th">Issued by</th>
                    <th className="th">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredDisp.map(d => (
                    <tr key={d.id} className="hover:bg-gray-50/70">
                      <td className="td text-xs text-gray-400">
                        <div>{new Date(d.dispatched_at).toLocaleDateString('en-PK')}</div>
                        <div className="text-gray-300">{new Date(d.dispatched_at).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}</div>
                      </td>
                      <td className="td font-mono text-xs">{d.inventory?.part_no}</td>
                      <td className="td text-gray-600">{d.inventory?.description}</td>
                      <td className="td text-center font-semibold">{d.qty}</td>
                      <td className="td"><span className={`badge ${getProjectColor(d.project_name)}`}>{d.project_name}</span></td>
                      <td className="td text-xs text-gray-400">{d.profiles?.full_name || '—'}</td>
                      <td className="td text-xs text-gray-400">{d.notes || '—'}</td>
                    </tr>
                  ))}
                  {filteredDisp.length === 0 && <tr><td colSpan={7} className="td text-center text-gray-400 py-8">Koi dispatch nahi mila</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PROJECT-WISE DRILL DOWN */}
      {!loading && active === 'project' && (
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center">
            <div>
              <span className="text-sm font-medium">{projects.length} projects</span>
              <p className="text-xs text-gray-400 mt-0.5">Project click karo detail dekhne ke liye</p>
            </div>
            <button className="btn btn-sm" onClick={exportProject}><Download size={12} /> Export</button>
          </div>
          {projects.length === 0 && <div className="p-8 text-center text-sm text-gray-400">Koi project data nahi — dispatch karo pehle</div>}
          <div className="divide-y divide-gray-100">
            {projects.map(p => (
              <div key={p.name}>
                <button
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left"
                  onClick={() => setExpandedProject(expandedProject === p.name ? null : p.name)}>
                  <span className={`badge ${getProjectColor(p.name)} px-3 py-1`}>{p.name}</span>
                  <div className="flex-1 flex items-center gap-6 text-sm">
                    <span className="text-gray-500">Total issued: <strong className="text-gray-800">{p.totalQty}</strong></span>
                    <span className="text-gray-500">Items: <strong className="text-gray-800">{p.skus.size} SKUs</strong></span>
                    <span className="text-gray-400 text-xs">Last: {new Date(p.lastDate).toLocaleDateString('en-PK')}</span>
                  </div>
                  {expandedProject === p.name
                    ? <ChevronDown size={15} className="text-gray-400 shrink-0" />
                    : <ChevronRight size={15} className="text-gray-400 shrink-0" />}
                </button>

                {expandedProject === p.name && (
                  <div className="bg-gray-50 border-t border-gray-100 px-4 py-3">
                    <table className="w-full text-sm">
                      <thead>
                        <tr>
                          <th className="th text-left">Part No</th>
                          <th className="th text-left">Description</th>
                          <th className="th text-center">Total Qty</th>
                          <th className="th text-left">Dispatch entries</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {Object.values(p.items).map(item => (
                          <tr key={item.part_no}>
                            <td className="td font-mono text-xs">{item.part_no}</td>
                            <td className="td text-gray-600">{item.desc}</td>
                            <td className="td text-center font-semibold">{item.totalQty}</td>
                            <td className="td text-xs text-gray-400">
                              {item.entries.map((e, i) => (
                                <span key={e.id}>
                                  {new Date(e.dispatched_at).toLocaleDateString('en-PK')} ×{e.qty}
                                  {i < item.entries.length - 1 ? ' · ' : ''}
                                </span>
                              ))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LOW STOCK */}
      {!loading && active === 'low' && (
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center">
            <span className={`text-sm font-medium ${lowStock.length > 0 ? 'text-amber-700' : 'text-green-700'}`}>
              {lowStock.length > 0 ? `⚠ ${lowStock.length} items low / out of stock` : '✓ Sab items well stocked hain'}
            </span>
            {lowStock.length > 0 && <button className="btn btn-sm" onClick={exportLowStock}><Download size={12} /> Export</button>}
          </div>
          {lowStock.length === 0 && <div className="p-8 text-center text-sm text-green-600">Sab theek hai — koi item low stock mein nahi</div>}
          {lowStock.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="th">Part No</th>
                    <th className="th">Description</th>
                    <th className="th">Category</th>
                    <th className="th">Source</th>
                    <th className="th text-center">In Hand</th>
                    <th className="th text-center">Threshold</th>
                    <th className="th">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {lowStock.sort((a, b) => a.in_hand - b.in_hand).map(i => (
                    <tr key={i.id} className="hover:bg-gray-50/70">
                      <td className="td font-mono text-xs font-medium">{i.part_no}</td>
                      <td className="td">{i.description}</td>
                      <td className="td">{i.categories?.name || '—'}</td>
                      <td className="td text-gray-400">{i.source || '—'}</td>
                      <td className={`td text-center font-semibold ${i.in_hand === 0 ? 'text-red-600' : 'text-amber-600'}`}>{i.in_hand}</td>
                      <td className="td text-center text-gray-400">{i.min_threshold || 5}</td>
                      <td className="td">
                        {i.in_hand === 0
                          ? <span className="badge badge-red">Out of stock</span>
                          : <span className="badge badge-amber">Low stock</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
