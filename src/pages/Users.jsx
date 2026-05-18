import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import toast from 'react-hot-toast'
import { UserPlus, Shield, Trash2, X, Save, Mail, Eye, EyeOff, Copy } from 'lucide-react'

const MODULES = [
  { key: 'inventory', label: 'Inventory' },
  { key: 'dispatch', label: 'Dispatch' },
  { key: 'reports', label: 'Reports' },
  { key: 'categories', label: 'Categories' },
  { key: 'fields', label: 'Custom Fields' },
]
const ACTIONS = [
  { key: 'can_view', label: 'View' },
  { key: 'can_add', label: 'Add' },
  { key: 'can_edit', label: 'Edit' },
  { key: 'can_delete', label: 'Delete' },
  { key: 'can_dispatch', label: 'Dispatch' },
]
const NOT_APPLICABLE = {
  dispatch: ['can_add', 'can_edit', 'can_delete'],
  reports: ['can_add', 'can_edit', 'can_delete', 'can_dispatch'],
  categories: ['can_dispatch'],
  fields: ['can_dispatch'],
}
const ROLES = ['manager', 'staff', 'viewer', 'custom']
const ROLE_PRESETS = {
  manager: { inventory: { can_view:true, can_add:true, can_edit:true, can_delete:false, can_dispatch:true }, dispatch: { can_view:true, can_dispatch:true }, reports: { can_view:true }, categories: { can_view:true, can_add:true, can_edit:true, can_delete:false }, fields: { can_view:true } },
  staff:   { inventory: { can_view:true, can_add:false, can_edit:false, can_delete:false, can_dispatch:true }, dispatch: { can_view:true, can_dispatch:true }, reports: { can_view:false }, categories: { can_view:true }, fields: { can_view:false } },
  viewer:  { inventory: { can_view:true }, dispatch: { can_view:true }, reports: { can_view:true }, categories: { can_view:true }, fields: { can_view:false } },
  custom:  {},
}
const ROLE_COLORS = { superadmin: 'badge-purple', manager: 'badge-blue', staff: 'badge-green', viewer: 'badge-gray', custom: 'badge-amber' }

function Toggle({ checked, onChange, disabled }) {
  return (
    <button type="button" onClick={() => !disabled && onChange(!checked)}
      className={`w-9 h-5 rounded-full transition-colors relative ${disabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'} ${checked ? 'bg-brand-500' : 'bg-gray-200'}`}>
      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${checked ? 'left-4' : 'left-0.5'}`} />
    </button>
  )
}

function PermissionsModal({ user, onClose, onSaved }) {
  const [perms, setPerms] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('permissions').select('*').eq('user_id', user.id)
      const map = {}
      MODULES.forEach(m => {
        const found = (data || []).find(p => p.module === m.key)
        map[m.key] = {
          can_view: false, can_add: false, can_edit: false, can_delete: false, can_dispatch: false,
          ...(found || {}),
          module: m.key
        }
      })
      setPerms(map)
    }
    load()
  }, [user.id])

  function applyPreset(role) {
    const preset = ROLE_PRESETS[role] || {}
    const newPerms = {}
    MODULES.forEach(m => {
      newPerms[m.key] = {
        can_view: false, can_add: false, can_edit: false, can_delete: false, can_dispatch: false,
        ...(preset[m.key] || {}),
        module: m.key
      }
    })
    setPerms(newPerms)
  }

  function toggle(module, action) {
    setPerms(p => ({ ...p, [module]: { ...p[module], [action]: !p[module][action] } }))
  }

  async function save() {
    setSaving(true)
    const records = MODULES.map(m => ({
      user_id: user.id,
      module: m.key,
      can_view: !!perms[m.key]?.can_view,
      can_add: !!perms[m.key]?.can_add,
      can_edit: !!perms[m.key]?.can_edit,
      can_delete: !!perms[m.key]?.can_delete,
      can_dispatch: !!perms[m.key]?.can_dispatch,
    }))
    const { error } = await supabase.from('permissions').upsert(records, { onConflict: 'user_id,module' })
    setSaving(false)
    if (error) { toast.error(error.message); return }
    toast.success('Permissions save ho gayi')
    onSaved()
  }

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white">
          <div>
            <h2 className="text-sm font-semibold">Permissions — {user.full_name}</h2>
            <p className="text-xs text-gray-400 capitalize mt-0.5">{user.role} role</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
        </div>

        <div className="px-5 pt-4 pb-2 flex items-center gap-2 flex-wrap">
          <span className="text-xs text-gray-500">Quick preset:</span>
          {['manager', 'staff', 'viewer'].map(r => (
            <button key={r} className="btn btn-sm capitalize" onClick={() => applyPreset(r)}>{r}</button>
          ))}
        </div>

        <div className="p-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="text-left text-xs font-medium text-gray-500 pb-3 pr-4">Module</th>
                {ACTIONS.map(a => (
                  <th key={a.key} className="text-center text-xs font-medium text-gray-500 pb-3 px-3">{a.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {MODULES.map(m => (
                <tr key={m.key} className="hover:bg-gray-50/50">
                  <td className="py-3 text-sm text-gray-700 font-medium pr-4">{m.label}</td>
                  {ACTIONS.map(action => {
                    const na = (NOT_APPLICABLE[m.key] || []).includes(action.key)
                    return (
                      <td key={action.key} className="py-3 text-center px-3">
                        {na
                          ? <span className="text-gray-200 text-base">—</span>
                          : <Toggle
                              checked={!!perms[m.key]?.[action.key]}
                              onChange={() => toggle(m.key, action.key)}
                            />
                        }
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-gray-100 flex justify-end gap-2 sticky bottom-0 bg-white">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            <Save size={13} />{saving ? 'Saving…' : 'Save permissions'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Users() {
  const { profile: me } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [permModal, setPermModal] = useState(null)
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('viewer')
  const [inviting, setInviting] = useState(false)
  const [tempCred, setTempCred] = useState(null)
  const [showPass, setShowPass] = useState(false)

  async function load() {
    const { data } = await supabase.from('profiles').select('*').order('created_at')
    setUsers(data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function invite() {
    if (!inviteName.trim()) { toast.error('Naam daalo'); return }
    if (!inviteEmail.trim()) { toast.error('Email daalo'); return }
    setInviting(true)

    const tempPassword = 'Store@' + Math.random().toString(36).slice(-6).toUpperCase()

    const { data, error } = await supabase.auth.signUp({
      email: inviteEmail.trim(),
      password: tempPassword,
      options: { data: { full_name: inviteName.trim(), role: inviteRole } }
    })

    if (error) { toast.error(error.message); setInviting(false); return }

    if (data?.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: inviteName.trim(),
        role: inviteRole,
        invited_by: me?.id,
        is_active: true
      }, { onConflict: 'id' })

      // set default permissions based on role
      const preset = ROLE_PRESETS[inviteRole] || {}
      const permRecords = MODULES.map(m => ({
        user_id: data.user.id,
        module: m.key,
        can_view: !!preset[m.key]?.can_view,
        can_add: !!preset[m.key]?.can_add,
        can_edit: !!preset[m.key]?.can_edit,
        can_delete: !!preset[m.key]?.can_delete,
        can_dispatch: !!preset[m.key]?.can_dispatch,
      }))
      await supabase.from('permissions').upsert(permRecords, { onConflict: 'user_id,module' })
    }

    setTempCred({ email: inviteEmail.trim(), password: tempPassword, name: inviteName.trim() })
    setInviteName(''); setInviteEmail(''); setInviteRole('viewer')
    setInviting(false)
    load()
  }

  async function toggleActive(userId, current) {
    await supabase.from('profiles').update({ is_active: !current }).eq('id', userId)
    toast.success(!current ? 'User active ho gaya' : 'User deactivate ho gaya')
    load()
  }

  async function changeRole(userId, role) {
    await supabase.from('profiles').update({ role }).eq('id', userId)
    // apply preset permissions
    const preset = ROLE_PRESETS[role] || {}
    const permRecords = MODULES.map(m => ({
      user_id: userId, module: m.key,
      can_view: !!preset[m.key]?.can_view, can_add: !!preset[m.key]?.can_add,
      can_edit: !!preset[m.key]?.can_edit, can_delete: !!preset[m.key]?.can_delete,
      can_dispatch: !!preset[m.key]?.can_dispatch,
    }))
    await supabase.from('permissions').upsert(permRecords, { onConflict: 'user_id,module' })
    toast.success('Role update ho gaya — permissions bhi set ho gayi')
    load()
  }

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => toast.success('Copy ho gaya'))
  }

  const initials = (name) => (name || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const avatarColors = ['bg-blue-100 text-blue-700', 'bg-green-100 text-green-700', 'bg-amber-100 text-amber-700', 'bg-purple-100 text-purple-700', 'bg-pink-100 text-pink-700']
  const getAvatarColor = (name) => avatarColors[(name || '').charCodeAt(0) % avatarColors.length]

  return (
    <div className="p-6">
      {permModal && (
        <PermissionsModal user={permModal} onClose={() => setPermModal(null)} onSaved={() => { setPermModal(null); load() }} />
      )}

      <div className="mb-5">
        <h1 className="text-lg font-semibold text-gray-900">Users & Roles</h1>
        <p className="text-sm text-gray-400">Invite-only access — sirf admin invited users login kar sakte hain</p>
      </div>

      {/* Temp credentials card */}
      {tempCred && (
        <div className="card p-4 mb-5 border-green-100 bg-green-50">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-green-800 mb-2">✓ {tempCred.name} ka account ban gaya — yeh credentials share karo:</p>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-green-700 w-16">Email:</span>
                  <code className="text-xs bg-white px-2 py-0.5 rounded border border-green-200">{tempCred.email}</code>
                  <button onClick={() => copyToClipboard(tempCred.email)} className="text-green-600 hover:text-green-800"><Copy size={12} /></button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-green-700 w-16">Password:</span>
                  <code className="text-xs bg-white px-2 py-0.5 rounded border border-green-200">
                    {showPass ? tempCred.password : '••••••••••'}
                  </code>
                  <button onClick={() => setShowPass(!showPass)} className="text-green-600"><Eye size={12} /></button>
                  <button onClick={() => copyToClipboard(tempCred.password)} className="text-green-600 hover:text-green-800"><Copy size={12} /></button>
                </div>
              </div>
              <p className="text-xs text-green-600 mt-2">User pehli login ke baad Settings mein password change kar sakta hai</p>
            </div>
            <button onClick={() => setTempCred(null)} className="text-green-400 hover:text-green-600"><X size={14} /></button>
          </div>
        </div>
      )}

      {/* Invite form */}
      <div className="card p-5 mb-5">
        <h2 className="text-sm font-medium text-gray-700 mb-4 flex items-center gap-2">
          <UserPlus size={15} /> Naya user invite karo
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
          <div>
            <label className="label">Full name</label>
            <input className="input" placeholder="Ahmed Khan" value={inviteName} onChange={e => setInviteName(e.target.value)} />
          </div>
          <div>
            <label className="label">Email address</label>
            <input className="input" type="email" placeholder="ahmed@company.com" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} />
          </div>
          <div>
            <label className="label">Role</label>
            <select className="input" value={inviteRole} onChange={e => setInviteRole(e.target.value)}>
              {ROLES.map(r => <option key={r} value={r} className="capitalize">{r}</option>)}
            </select>
          </div>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-1.5 flex items-center gap-1.5">
            <Mail size={12} /> Direct signup band hai — sirf admin-invited users access kar sakte hain
          </p>
          <button className="btn btn-primary" onClick={invite} disabled={inviting}>
            <UserPlus size={13} />{inviting ? 'Creating…' : 'Create user'}
          </button>
        </div>
      </div>

      {/* Users list */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-sm font-medium text-gray-700">Users ({users.length})</h2>
        </div>
        <div className="divide-y divide-gray-50">
          {loading && <div className="p-6 text-sm text-gray-400">Loading…</div>}
          {users.map(u => (
            <div key={u.id} className={`flex items-center gap-3 px-4 py-3 ${!u.is_active ? 'opacity-50' : ''}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${getAvatarColor(u.full_name)}`}>
                {initials(u.full_name)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-gray-900 flex items-center gap-2">
                  {u.full_name}
                  {u.id === me?.id && <span className="text-xs text-gray-400">(aap)</span>}
                  {!u.is_active && <span className="badge badge-red text-xs">Inactive</span>}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap justify-end">
                {u.id !== me?.id && u.role !== 'superadmin' ? (
                  <select className="input py-1 text-xs w-28" value={u.role} onChange={e => changeRole(u.id, e.target.value)}>
                    {ROLES.map(r => <option key={r} value={r} className="capitalize">{r}</option>)}
                  </select>
                ) : (
                  <span className={`badge ${ROLE_COLORS[u.role] || 'badge-gray'} capitalize`}>{u.role}</span>
                )}
                {u.id !== me?.id && u.role !== 'superadmin' && (
                  <button className="btn btn-sm" onClick={() => setPermModal(u)}>
                    <Shield size={12} /> Permissions
                  </button>
                )}
                {u.id !== me?.id && u.role !== 'superadmin' && (
                  <button
                    className={`btn btn-sm ${u.is_active ? 'btn-danger' : ''}`}
                    onClick={() => toggleActive(u.id, u.is_active)}>
                    {u.is_active ? <EyeOff size={12} /> : <Eye size={12} />}
                    {u.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Role descriptions */}
      <div className="card p-4 mt-4">
        <h3 className="text-xs font-medium text-gray-500 mb-3 uppercase tracking-wider">Role descriptions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-600">
          <div className="flex gap-2"><span className="badge badge-blue">manager</span><span>Inventory add/edit, dispatch, reports dekh sakta hai</span></div>
          <div className="flex gap-2"><span className="badge badge-green">staff</span><span>Sirf dispatch kar sakta hai, inventory view</span></div>
          <div className="flex gap-2"><span className="badge badge-gray">viewer</span><span>Sirf dekh sakta hai, kuch change nahi</span></div>
          <div className="flex gap-2"><span className="badge badge-amber">custom</span><span>Admin manually permissions set kare</span></div>
        </div>
      </div>
    </div>
  )
}
