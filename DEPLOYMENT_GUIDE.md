# StoreIQ — Deployment Guide
## LV Switchgear Store Management System

---

## STEP 1 — Supabase Setup (Database)

1. **https://supabase.com** par jao → "Start your project" → GitHub se sign up karo (free)

2. **New project** banao:
   - Organization: apni company ka naam
   - Project name: `storeiq`
   - Database password: koi strong password (save kar lo)
   - Region: `Southeast Asia (Singapore)` — Pakistan ke liye best

3. Project ban jaye (2-3 min lagta hai), phir:
   - Left sidebar → **SQL Editor**
   - `supabase_schema.sql` file ka poora content copy karo
   - Paste karo → **Run** click karo
   - ✅ "Success" aaye toh database ready hai

4. **Keys lena:**
   - Left sidebar → **Settings** → **API**
   - Copy karo:
     - `Project URL` → ye hai `VITE_SUPABASE_URL`
     - `anon public` key → ye hai `VITE_SUPABASE_ANON_KEY`

5. **Disable public signup** (IMPORTANT):
   - Left sidebar → **Authentication** → **Providers** → **Email**
   - "Enable Email provider" ON rakho
   - **"Confirm email"** OFF karo (for simplicity)
   - **Authentication** → **Settings**
   - "Enable email confirmations" → OFF
   - "Disable signup" → **ON** ✅

---

## STEP 2 — GitHub Setup (Code)

1. **https://github.com** → Sign up (free)

2. **New repository** banao:
   - Name: `storeiq`
   - Private rakho ✅
   - Create repository

3. Apne computer pe terminal kholo aur yeh commands chalaao:

```bash
cd storeiq-folder       # apna folder kahan hai wahan jao
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/TUMHARA_USERNAME/storeiq.git
git push -u origin main
```

---

## STEP 3 — Vercel Deploy (Live URL)

1. **https://vercel.com** → "Sign up" → GitHub se login karo

2. **"Add New Project"** → apna `storeiq` repo select karo → Import

3. **Environment Variables** section mein yeh add karo:
   ```
   VITE_SUPABASE_URL     = paste karo Supabase URL
   VITE_SUPABASE_ANON_KEY = paste karo Supabase anon key
   ```

4. **Deploy** click karo → 2-3 minute mein live ho jayega!

5. Tumhara URL milega: `storeiq-xyz.vercel.app` ✅

---

## STEP 4 — First Admin Account Banana

1. Supabase → **SQL Editor** → yeh run karo (apna email/password dalo):

```sql
-- Pehle auth user banao
SELECT supabase_auth.create_user(
  '{"email": "admin@tumharacompany.com", "password": "StrongPass123!", "email_confirm": true}'::jsonb
);
```

**Ya iska asan tarika:**
- Supabase → **Authentication** → **Users** → **"Add user"**
- Email aur password dalo → Create
- Phir **SQL Editor** mein:

```sql
UPDATE public.profiles 
SET role = 'superadmin', full_name = 'Super Admin'
WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@tumharacompany.com');
```

2. Ab `storeiq-xyz.vercel.app` kholo → email/password se login karo

---

## STEP 5 — Naaye Users Invite Karna

1. System mein login karo (superadmin)
2. Left sidebar → **Users & Roles**
3. **"Invite new user"** section:
   - Naam, email, role bharo
   - **"Send invite"** click karo
   - System ek temporary password generate karega — woh user ko bata do
4. User pehli baar login kare → Settings mein password change kare

---

## Custom Domain (Optional — FREE)

Agar `storeiq.tumharacompany.com` chahiye:
1. Vercel → Project → **Settings** → **Domains**
2. Apna domain add karo → DNS records set karo (domain provider se)

---

## System Features Summary

| Feature | Status |
|---------|--------|
| Multi-user login | ✅ |
| Invite-only signup | ✅ |
| Role-based access (superadmin/manager/staff/viewer) | ✅ |
| Per-user permission toggles | ✅ |
| Inventory management | ✅ |
| Excel import/export | ✅ |
| Dispatch to floor | ✅ |
| Project tracking | ✅ |
| Custom categories | ✅ |
| Custom fields per category | ✅ |
| Low stock alerts | ✅ |
| Reports (4 types) | ✅ |
| Real-time database | ✅ |
| Mobile responsive | ✅ |

---

## Tech Stack

- **Frontend:** React + Vite + Tailwind CSS
- **Database:** Supabase (PostgreSQL)
- **Auth:** Supabase Auth (invite-only)
- **Hosting:** Vercel (free tier)
- **Monthly cost:** $0 (free tiers sufficient for this scale)

---

## Koi Masla Ho Toh

Supabase SQL Editor mein yeh check karo:
```sql
SELECT * FROM public.profiles;
SELECT * FROM public.categories;
SELECT * FROM public.inventory LIMIT 5;
```

Sab tables dikh rahe hain toh sab theek hai ✅
