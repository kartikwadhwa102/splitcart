import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { createApi } from './server/api.js';

// Live room API inside the dev server, so `npm run dev:lan` supports real phone joining too.
const liveRooms = () => ({
  name: 'splitcart-live-rooms',
  configureServer(server) { server.middlewares.use(createApi()); },
  configurePreviewServer(server) { server.middlewares.use(createApi()); },
});

// `npm run build`        -> normal multi-file build in dist/
// `npm run build:single` -> one self-contained HTML file in dist-single/ (easy to share/demo)
export default defineConfig(({ mode }) => ({
  plugins: mode === 'single' ? [react(), viteSingleFile()] : [react(), liveRooms()],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist' },
}));
