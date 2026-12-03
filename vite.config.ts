import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Chemins relatifs : le site fonctionne dans un sous-dossier comme sur un hébergement statique
// (les photos de `public/photos/` sont servies à côté de la page, et non intégrées dedans).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});
