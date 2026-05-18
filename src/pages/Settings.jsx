import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { Save, Lock, User, Shield, Database } from 'lucide-react'

export default function Settings() {
  const { profile, refetchProfile } = useAuth()
  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [savingPass, setSavingPass] = useState(false)

  async function saveName() {
    if (!fullName.trim()) { toast.error('Naam daalo'); return }
    setSavingName(true)
    const { error } = await supabase.from('profiles').update({ full_name: fullName.trim() }).eq('id', profile.id)
    setSavingName(false)
    if (error) { toast.error(error.message); return }
    toast.success('Naam update ho gaya')
    if (refetchProfile) refetchProfile()
  }

  async function changePassword() {
    if (!password || password.length < 8) { toast.error('Password kam az kam 8 characters ka hona chahiye'); return }
    if (password !== confirm) { toast.error('Passwords match nahi kar rahe'); return }
    setSavingPass(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSavingPass(false)
    if (error) { toast.error(error.message); return }
    toast.success('Password change ho gaya')
    setPassword(''); setConfirm('')
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-lg font-semibold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-400">Account aur system settings</p>
      </div>

      <div className="max-w-lg space-y-4">
        {/* Profile */}
        <div className="card p-5">
          <h2 className="text-sm font-medium text-gray-700 mb-4 flex items-center gap-2">
            <User size={14} /> My profile
          </h2>
          <div className="space-y-3">
            <div>
              <label className="label">Full name</label>
              <input className="input" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Apna naam daalo" />
            </div>
            <div>
              <label className="label">Role</label>
              <input className="input capitalize" value={profile?.role || ''} disabled />
            </div>
            <button className="btn btn-primary" onClick={saveName} disabled={savingName}>
              <Save size={13} />{savingName ? 'Saving…' : 'Save naam'}
            </button>
          </div>
        </div>

        {/* Password */}
        <div className="card p-5">
          <h2 className="text-sm font-medium text-gray-700 mb-4 flex items-center gap-2">
            <Lock size={14} /> Password change karo
          </h2>
          <div className="space-y-3">
            <div>
              <label className="label">Naya password</label>
              <input className="input" type="password" placeholder="Kam az kam 8 characters"
                value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            <div>
              <label className="label">Confirm password</label>
              <input className="input" type="password" placeholder="Dobara likhو"
                value={confirm} onChange={e => setConfirm(e.target.value)} />
            </div>
            <button className="btn btn-primary" onClick={changePassword} disabled={savingPass}>
              <Save size={13} />{savingPass ? 'Changing…' : 'Password change karo'}
            </button>
          </div>
        </div>

        {/* System info — superadmin only */}
        {profile?.role === 'superadmin' && (
          <div className="card p-5">
            <h2 className="text-sm font-medium text-gray-700 mb-4 flex items-center gap-2">
              <Shield size={14} /> System info
            </h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between items-center py-1.5 border-b border-gray-50">
                <span className="text-gray-600">Direct signup</span>
                <span className="badge badge-red">Disabled — invite only</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-gray-50">
                <span className="text-gray-600">Access control</span>
                <span className="badge badge-green">Role-based permissions</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-gray-50">
                <span className="text-gray-600">Database</span>
                <span className="badge badge-blue">Supabase PostgreSQL</span>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-gray-600">Multi-project tracking</span>
                <span className="badge badge-green">Enabled</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
