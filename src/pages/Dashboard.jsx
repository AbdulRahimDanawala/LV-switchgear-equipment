import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Package, Layers, ArrowUpRight, FolderOpen, AlertTriangle, RefreshCw } from 'lucide-react'

function MetricCard({ label, value, sub, icon: Icon, color = 'blue' }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    amber: 'bg-amber-50 text-amber-600',
    purple: 'bg-purple-50 text-purple-600',
  }
  return (
    <div className="card p-4 flex items-start gap-3">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${colors[color]}`}>
        <Icon size={18} />
      </div>
      <div>
        <p className="text-xs text-gray-500 mb-0.5">{label}</p>
        <p className="text-2xl font-semibold text-gray-900">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [stats, setStats] = useState({ skus: 0, inhand: 0, onfloor: 0, projects: 0 })
  const [lowStock, setLowStock] = useState([])
  const [recentDispatches, setRecentDispatches] = useState([])
  const [catStats, setCatStats] = useState([])
  const [projectStats, setProjectStats] = useState([])
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    const [{ data: inv }, { data: disp }] = await Promise.all([
      supabase.from('inventory').select('*, categories(name,color)'),
      supabase.from('dispatches')
        .select('*, inventory(part_no,description,categories(name)), profiles(full_name)')
        .order('dispatched_at', { ascending: false })
        .limit(10),
    ])

    if (inv) {
      const totalInHand = inv.reduce((s, i) => s + (i.in_hand || 0), 0)
      const totalOnFloor = inv.reduce((s, i) => s + (i.on_floor || 0), 0)

      // project stats from dispatches
      const projMap = {}
      if (disp) {
        disp.forEach(d => {
          if (!projMap[d.project_name]) {
            projMap[d.project_name] = { name: d.project_name, totalQty: 0, skus: new Set(), lastDate: d.dispatched_at }
          }
          projMap[d.project_name].totalQty += d.qty
          projMap[d.project_name].skus.add(d.inventory?.part_no)
          if (d.dispatched_at > projMap[d.project_name].lastDate) projMap[d.project_name].lastDate = d.dispatched_at
        })
      }
      const projects = Object.values(projMap)
      setProjectStats(projects)
      setStats({ skus: inv.length, inhand: totalInHand, onfloor: totalOnFloor, projects: projects.length })
      setLowStock(inv.filter(i => i.in_hand <= (i.min_threshold || 5) && i.in_hand >= 0).slice(0, 5))

      const cats = {}
      inv.forEach(i => {
        const c = i.categories?.name || 'Other'
        if (!cats[c]) cats[c] = { name: c, inhand: 0 }
        cats[c].inhand += i.in_hand || 0
      })
      setCatStats(Object.values(cats).sort((a, b) => b.inhand - a.inhand).slice(0, 7))
    }
    if (disp) setRecentDispatches(disp)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const maxCat = Math.max(...catStats.map(c => c.inhand), 1)

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-400">{new Date().toLocaleDateString('en-PK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        <button onClick={load} className="btn"><RefreshCw size={13} /> Refresh</button>
      </div>

      {lowStock.length > 0 && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 mb-5 text-sm text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <div>
            <span className="font-medium">Low stock alert: </span>
            {lowStock.map((i, idx) => (
              <span key={i.id}>{i.part_no} <span className="text-amber-600">({i.in_hand} left)</span>{idx < lowStock.length - 1 ? ', ' : ''}</span>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard label="Total SKUs" value={stats.skus} sub="unique items" icon={Package} color="blue" />
        <MetricCard label="In Hand" value={stats.inhand.toLocaleString()} sub="store balance" icon={Layers} color="green" />
        <MetricCard label="On Floor" value={stats.onfloor.toLocaleString()} sub="issued to site" icon={ArrowUpRight} color="amber" />
        <MetricCard label="Active Projects" value={stats.projects} sub="receiving items" icon={FolderOpen} color="purple" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <div className="card p-4">
          <h2 className="text-sm font-medium text-gray-700 mb-4">In-hand by category</h2>
          {loading && <p className="text-sm text-gray-400">Loading…</p>}
          {catStats.map(c => (
            <div key={c.name} className="mb-3">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>{c.name}</span><span className="font-medium text-gray-700">{c.inhand}</span>
              </div>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-brand-500 rounded-full transition-all" style={{ width: `${Math.round(c.inhand / maxCat * 100)}%` }} />
              </div>
            </div>
          ))}
          {!loading && catStats.length === 0 && <p className="text-sm text-gray-400">No inventory data yet</p>}
        </div>

        <div className="card p-4">
          <h2 className="text-sm font-medium text-gray-700 mb-4">Recent dispatches</h2>
          {!loading && recentDispatches.length === 0 && <p className="text-sm text-gray-400">No dispatches yet</p>}
          <div className="space-y-2">
            {recentDispatches.map(d => (
              <div key={d.id} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                <div>
                  <span className="text-sm font-medium text-gray-800">{d.inventory?.part_no}</span>
                  <span className="text-xs text-gray-400 ml-1.5">×{d.qty}</span>
                  <div className="text-xs text-gray-400">{d.profiles?.full_name || 'Unknown'}</div>
                </div>
                <div className="text-right">
                  <span className="badge badge-amber">{d.project_name}</span>
                  <div className="text-xs text-gray-400 mt-0.5">{new Date(d.dispatched_at).toLocaleDateString('en-PK')}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Project-wise floor stock — key feature */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <h2 className="text-sm font-medium text-gray-700">Project-wise floor stock</h2>
          <p className="text-xs text-gray-400 mt-0.5">Items currently on floor per project — one item can be in multiple projects</p>
        </div>
        {loading && <div className="p-6 text-sm text-gray-400">Loading…</div>}
        {!loading && projectStats.length === 0 && <div className="p-6 text-sm text-gray-400">No project data yet — dispatch items to see project breakdown</div>}
        {!loading && projectStats.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="th">Project</th>
                  <th className="th text-center">Total Qty Issued</th>
                  <th className="th text-center">Unique Items</th>
                  <th className="th">Last Dispatch</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {projectStats.sort((a,b) => new Date(b.lastDate) - new Date(a.lastDate)).map(p => (
                  <tr key={p.name} className="hover:bg-gray-50/70">
                    <td className="td font-medium text-gray-800">{p.name}</td>
                    <td className="td text-center font-semibold">{p.totalQty}</td>
                    <td className="td text-center">{p.skus.size} SKUs</td>
                    <td className="td text-xs text-gray-400">{new Date(p.lastDate).toLocaleDateString('en-PK')}</td>
                    <td className="td"><span className="badge badge-green">Active</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
