import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Копирует итоговый single-file бандл в понятное имя файла и в dist/web для фолбэка */
function renameLocalBundlePlugin(): Plugin {
  return {
    name: 'rename-local-bundle',
    closeBundle() {
      const outDir = path.resolve(process.cwd(), 'dist/local');
      const webOutDir = path.resolve(process.cwd(), 'dist/web');
      const srcFile = path.join(outDir, 'index.html');
      const targetFile = path.join(outDir, 'FamilyBudget-Local.html');

      if (fs.existsSync(srcFile)) {
        fs.copyFileSync(srcFile, targetFile);
        if (fs.existsSync(webOutDir)) {
          fs.copyFileSync(targetFile, path.join(webOutDir, 'FamilyBudget-Local.html'));
        }
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const isPersonal = mode === 'personal';

  return {
    // Относительные пути позволяют открывать файл двойным кликом с диска
    // и деплоить на GitHub Pages под любым именем репозитория без ошибок 404
    base: './',
    define: {
      __APP_CONTOUR__: JSON.stringify(isPersonal ? 'personal' : 'seminar'),
    },
    plugins: [
      react(),
      tailwindcss(),
      ...(isPersonal ? [viteSingleFile(), renameLocalBundlePlugin()] : []),
    ],
    build: {
      outDir: isPersonal ? 'dist/local' : 'dist/web',
      emptyOutDir: true,
    },
  };
});