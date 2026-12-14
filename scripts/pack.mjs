import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const MAX_BYTES = 100 * 1024; // Жесткий лимит: 100 КБ (102 400 байт)
const OUTPUT_FILE = 'task_context.md';

const SCOPES = {
  full: null,
  core: 'docs/**/*,src/core/**/*,package.json,vite.config.ts',
  seminar: 'docs/**/*,src/core/types.ts,src/components/**/*,src/modes/seminar/**/*,src/App.tsx',
  personal: 'docs/**/*,src/core/types.ts,src/components/**/*,src/modes/personal/**/*,src/App.tsx',
};

const scopeName = process.argv[2] || 'full';
if (!(scopeName in SCOPES)) {
  console.error(`[pack] Неизвестный профиль "${scopeName}". Доступны: full, core, seminar, personal`);
  process.exit(1);
}

// Очищаем старые части перед упаковкой
for (const file of fs.readdirSync('.')) {
  if (/^task_context(\.part\d+)?\.md$/.test(file)) {
    fs.rmSync(file, { force: true });
  }
}

function runRepomix(extraArgs = []) {
  const args = ['repomix', ...extraArgs];
  if (SCOPES[scopeName]) {
    args.push('--include', SCOPES[scopeName]);
  }
  const res = spawnSync('npx', args, { stdio: 'inherit', shell: true });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

const formatKB = (bytes) => (bytes / 1024).toFixed(1);

// Проход 1: стандартная упаковка
runRepomix();
let size = fs.statSync(OUTPUT_FILE).size;

// Проход 2: авто-сжатие пустых строк при превышении 100 КБ
if (size > MAX_BYTES) {
  console.log(`[pack] Размер ${formatKB(size)} КБ > 100 КБ. Сжимаем пустые строки...`);
  runRepomix(['--remove-empty-lines']);
  size = fs.statSync(OUTPUT_FILE).size;
}

if (size <= MAX_BYTES) {
  const pct = ((size / MAX_BYTES) * 100).toFixed(1);
  console.log(`\n[pack:${scopeName}] OK: ${OUTPUT_FILE} — ${formatKB(size)} КБ / 100.0 КБ (${pct}%)`);
  process.exit(0);
}

// Проход 3: безопасное разбиение по границам файлов (без разрыва кода), каждый файл <= 100 КБ
const content = fs.readFileSync(OUTPUT_FILE, 'utf8');
const marker = '\n## File: ';
const firstFileIdx = content.indexOf(marker);

if (firstFileIdx === -1) {
  console.error(`[pack] Ошибка: файл превышает 100 КБ (${formatKB(size)} КБ) и не может быть разбит.`);
  process.exit(1);
}

const header = content.slice(0, firstFileIdx);
const rawBlocks = content.slice(firstFileIdx + 1).split(marker);
const blocks = rawBlocks.map((b, i) => (i === 0 ? `\n${b}` : `${marker}${b}`));

const parts = [];
let current = header;

for (const block of blocks) {
  const candidate = current + block;
  if (Buffer.byteLength(candidate, 'utf8') <= MAX_BYTES - 120) {
    current = candidate;
  } else {
    parts.push(current);
    current = `# File Summary (Continued)\n${block}`;
  }
}
if (current) parts.push(current);

fs.rmSync(OUTPUT_FILE, { force: true });
parts.forEach((partContent, idx) => {
  const partName = `task_context.part${idx + 1}.md`;
  const banner = `<!-- Часть ${idx + 1} из ${parts.length} -->\n`;
  fs.writeFileSync(partName, banner + partContent, 'utf8');
  const partSize = fs.statSync(partName).size;
  console.log(`[pack] Создан ${partName} — ${formatKB(partSize)} КБ / 100.0 КБ`);
});

console.log(
  `\n[pack] Полный проект разбит на ${parts.length} части (< 100 КБ каждая). ` +
    `Для упаковки одного контура в один файл используйте: npm run pack:core | pack:seminar | pack:personal`
);