import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  // stop a phone app from being built against localhost, which a phone cannot reach
  if (mode === 'app') {
    const url = loadEnv(mode, process.cwd()).VITE_API_BASE_URL ?? ''
    if (!url.startsWith('https://') || url.includes('yourshop.com') || url.includes('localhost'))
      throw new Error('Set VITE_API_BASE_URL in frontend/.env.app to your live HTTPS API address.')
  }
  return { plugins: [react(), tailwindcss()] }
})
