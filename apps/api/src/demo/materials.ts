import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';

export interface MaterialsItem {
  id: number;
  clientName: string;
  supplierName: string | null;
  supplierSku: string | null;
  quantity: number;
  unit: string;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  status: 'matched' | 'pending';
}

export interface Materials {
  number: string;
  paymentStatus: string;
  processedCount: number;
  totalCount: number;
  currency: string;
  totalKopecks: number;
  payer: {
    name: string;
    inn: string;
    kpp: string | null;
    address: string;
    email: string;
    isFictional: boolean;
    note: string | null;
  };
  invoice: {
    number: string;
    isTraining: boolean;
    note: string | null;
  };
  items: MaterialsItem[];
}

/** Ищем каталог materials/: явная переменная, затем корень монорепозитория. */
export function resolveMaterialsDir(): string {
  const candidates = [
    env.materialsDir,
    resolve(process.cwd(), 'materials'),
    resolve(process.cwd(), '../../materials'),
    fileURLToPath(new URL('../../../../materials', import.meta.url)),
  ].filter((dir): dir is string => Boolean(dir));

  const found = candidates.find((dir) => existsSync(join(dir, 'order.json')));
  if (!found) {
    throw new Error(`Не найден каталог с учебными данными (order.json). Проверены: ${candidates.join(', ')}`);
  }
  return found;
}

/** Минимальный разбор CSV: кавычки, запятые внутри кавычек, удвоенные кавычки. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value !== ''));
}

function csvToItems(text: string): MaterialsItem[] {
  // Файл сохранён с BOM: без этого первый заголовок читался бы как «\ufeffid».
  const [header, ...rows] = parseCsv(text.replace(/^\ufeff/, ''));
  if (!header) throw new Error('positions.csv пуст');

  const text_ = (value: string | undefined): string | null => (value ? value : null);
  const number_ = (value: string | undefined): number | null => (value ? Number(value) : null);

  return rows.map((cells) => {
    const record = Object.fromEntries(header.map((name, index) => [name, cells[index]]));
    return {
      id: Number(record.id),
      clientName: record.clientName ?? '',
      supplierName: text_(record.supplierName),
      supplierSku: text_(record.supplierSku),
      quantity: Number(record.quantity),
      unit: record.unit ?? '',
      unitPriceKopecks: number_(record.unitPriceKopecks),
      lineTotalKopecks: number_(record.lineTotalKopecks),
      shippingEta: text_(record.shippingEta),
      status: record.status as MaterialsItem['status'],
    };
  });
}

/**
 * Проверяем учебные данные до того, как положить их в БД: расхождение сумм в сиде
 * потом выглядело бы как ошибка интерфейса.
 */
export function validateMaterials(materials: Materials, csvItems: MaterialsItem[] | null): void {
  const problems: string[] = [];
  const matched = materials.items.filter((item) => item.status === 'matched');

  if (materials.items.length !== materials.totalCount) {
    problems.push(`позиций ${materials.items.length}, а totalCount = ${materials.totalCount}`);
  }
  if (matched.length !== materials.processedCount) {
    problems.push(`подобрано ${matched.length}, а processedCount = ${materials.processedCount}`);
  }

  const total = matched.reduce((acc, item) => acc + (item.lineTotalKopecks ?? 0), 0);
  if (total !== materials.totalKopecks) {
    problems.push(`сумма подобранных строк ${total}, а totalKopecks = ${materials.totalKopecks}`);
  }

  for (const item of matched) {
    if (item.unitPriceKopecks === null || item.lineTotalKopecks === null || !item.supplierName) {
      problems.push(`позиция ${item.id}: подобрана, но без цены или товара поставщика`);
    } else if (Math.round(item.quantity * item.unitPriceKopecks) !== item.lineTotalKopecks) {
      problems.push(`позиция ${item.id}: количество × цена не равно сумме строки`);
    }
  }

  if (csvItems && JSON.stringify(csvItems) !== JSON.stringify(materials.items.map(normalizeItem))) {
    problems.push('positions.csv расходится с позициями в order.json');
  }

  if (problems.length > 0) {
    throw new Error(`Учебные данные не согласованы: ${problems.join('; ')}`);
  }
}

/** Порядок полей как в CSV — чтобы сравнивать строки простым JSON.stringify. */
function normalizeItem(item: MaterialsItem): MaterialsItem {
  return {
    id: item.id,
    clientName: item.clientName,
    supplierName: item.supplierName,
    supplierSku: item.supplierSku,
    quantity: item.quantity,
    unit: item.unit,
    unitPriceKopecks: item.unitPriceKopecks,
    lineTotalKopecks: item.lineTotalKopecks,
    shippingEta: item.shippingEta,
    status: item.status,
  };
}

/** order.json — основной источник; positions.csv используется для сверки позиций. */
export function loadMaterials(dir: string = resolveMaterialsDir()): Materials {
  const raw = JSON.parse(readFileSync(join(dir, 'order.json'), 'utf8')) as Materials;
  const materials: Materials = { ...raw, items: raw.items.map(normalizeItem) };

  const csvPath = join(dir, 'positions.csv');
  const csvItems = existsSync(csvPath) ? csvToItems(readFileSync(csvPath, 'utf8')) : null;

  validateMaterials(materials, csvItems);
  return materials;
}
