import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // Chemins relatifs : l'application fonctionne sous n'importe quel sous-chemin (GitHub Pages)
  base: './',
  plugins: [
    react(),
    tailwindcss(),
  ],
})
