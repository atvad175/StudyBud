/* global process */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

// The browser build needs the Supabase connection values.
//
// The original VITE_* pair in this Vercel project points at a Supabase project
// that no longer resolves, so the newer NEXT_PUBLIC_* names are preferred and
// the VITE_* names stay as a fallback for anyone running an older .env.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''

// `vite preview` and `vercel dev` serve the built app locally. Reuse the same
// security headers that vercel.json sends in production so local checks catch
// policy mistakes before deployment.
const readPreviewHeaders = () => {
  try {
    const vercelConfig = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'vercel.json'), 'utf8'))
    const headers = {}
    for (const entry of vercelConfig.headers || []) {
      if (entry.source !== '/(.*)') continue
      for (const header of entry.headers || []) headers[header.key] = header.value
    }
    return headers
  } catch {
    return {}
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
    },
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
  },
  server: {
    allowedHosts: true,
  },
  preview: {
    headers: readPreviewHeaders(),
  },
})
