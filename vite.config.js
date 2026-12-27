import {defineConfig} from 'vite';

// Pages: 404.html is GitHub Pages' not-found page. Three main pages: the portfolio (index.html), the digital card (/card/) and the project form (/project/).
// In development, /work/ (the list of all works) and /work/<slug>/ (a shared project link) serve the portfolio page; the build
// writes a real page for each project (scripts/project-pages.mjs).
const projectLinks = {
  name: 'project-links',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (/^\/work(\/[^/.]+)?\/?(\?.*)?$/.test(req.url)) req.url = '/index.html';
      next();
    });
  },
};

export default defineConfig({
  plugins: [projectLinks],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        card: 'card/index.html',
        project: 'project/index.html',
        // Brand discovery form for clients: only reached by a direct link (noindex, not linked, not in the sitemap).
        brandForm: 'marka-kesif-formu/index.html',
        brandAnalysis: 'marka-analiz-formu/index.html', // same rules: direct link only
        notFound: '404.html',
      },
    },
  },
});
