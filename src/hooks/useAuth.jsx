import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [permissions, setPermissions] = useState({})
  const [loading, setLoading] = useState(true)

  async function fetchProfile(userId) {
    const { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    if (prof) {
      setProfile(prof)
      const { data: perms } = await supabase
        .from('permissions')
        .select('*')
        .eq('user_id', userId)
      const permMap = {}
      ;(perms || []).forEach(p => { permMap[p.module] = p })
      setPermissions(permMap)
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchProfile(session.user.id).finally(() => setLoading(false))
      else setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchProfile(session.user.id)
      else { setProfile(null); setPermissions({}) }
    })
    return () => subscription.unsubscribe()
  }, [])

  function can(module, action = 'view') {
    if (profile?.role === 'superadmin') return true
    if (profile?.role === 'manager') {
      if (['inventory','dispatch','reports','categories'].includes(module)) return true
      if (module === 'users') return false
    }
    const p = permissions[module]
    if (!p) return false
    const map = { view: 'can_view', add: 'can_add', edit: 'can_edit', delete: 'can_delete', dispatch: 'can_dispatch' }
    return !!p[map[action]]
  }

  async function signOut() {
    await supabase.auth.signOut()
    setUser(null); setProfile(null); setPermissions({})
  }

  return (
    <AuthContext.Provider value={{ user, profile, permissions, loading, can, signOut, refetchProfile: () => fetchProfile(user?.id) }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
