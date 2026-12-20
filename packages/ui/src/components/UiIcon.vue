<script setup lang="ts">
/** Небольшой набор контурных иконок 24×24 — без отдельной библиотеки. */
export type IconName =
  | 'check'
  | 'check-circle'
  | 'clock'
  | 'download'
  | 'truck'
  | 'alert'
  | 'info'
  | 'corner-down-right'
  | 'x'
  | 'file'
  | 'chevron-down'
  | 'external'
  | 'package'
  | 'ban'
  | 'more'
  | 'arrow-left'
  | 'arrow-right'
  | 'flask'
  | 'wallet'
  | 'search';

type Shape = { d: string } | { cx: number; cy: number; r: number };

const ICONS: Record<IconName, Shape[]> = {
  check: [{ d: 'M20 6 9 17l-5-5' }],
  'check-circle': [{ cx: 12, cy: 12, r: 10 }, { d: 'm9 12 2 2 4-4' }],
  clock: [{ cx: 12, cy: 12, r: 10 }, { d: 'M12 6v6l4 2' }],
  download: [{ d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }, { d: 'm7 10 5 5 5-5' }, { d: 'M12 15V3' }],
  truck: [
    { d: 'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2' },
    { d: 'M15 18H9' },
    { d: 'M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14' },
    { cx: 17, cy: 18, r: 2 },
    { cx: 7, cy: 18, r: 2 },
  ],
  alert: [
    { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' },
    { d: 'M12 9v4' },
    { d: 'M12 17h.01' },
  ],
  info: [{ cx: 12, cy: 12, r: 10 }, { d: 'M12 16v-4' }, { d: 'M12 8h.01' }],
  'corner-down-right': [{ d: 'm15 10 5 5-5 5' }, { d: 'M4 4v7a4 4 0 0 0 4 4h12' }],
  x: [{ d: 'M18 6 6 18' }, { d: 'm6 6 12 12' }],
  file: [
    { d: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z' },
    { d: 'M14 2v4a2 2 0 0 0 2 2h4' },
    { d: 'M10 9H8' },
    { d: 'M16 13H8' },
    { d: 'M16 17H8' },
  ],
  'chevron-down': [{ d: 'm6 9 6 6 6-6' }],
  external: [
    { d: 'M15 3h6v6' },
    { d: 'M10 14 21 3' },
    { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' },
  ],
  package: [
    { d: 'm7.5 4.27 9 5.15' },
    { d: 'M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z' },
    { d: 'm3.3 7 8.7 5 8.7-5' },
    { d: 'M12 22V12' },
  ],
  ban: [{ cx: 12, cy: 12, r: 10 }, { d: 'm4.9 4.9 14.2 14.2' }],
  more: [
    { cx: 5, cy: 12, r: 1 },
    { cx: 12, cy: 12, r: 1 },
    { cx: 19, cy: 12, r: 1 },
  ],
  'arrow-left': [{ d: 'm12 19-7-7 7-7' }, { d: 'M19 12H5' }],
  'arrow-right': [{ d: 'M5 12h14' }, { d: 'm12 5 7 7-7 7' }],
  flask: [
    { d: 'M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2' },
    { d: 'M8.5 2h7' },
    { d: 'M7 16h10' },
  ],
  wallet: [
    { d: 'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1' },
    { d: 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4' },
  ],
  search: [{ cx: 11, cy: 11, r: 8 }, { d: 'm21 21-4.3-4.3' }],
};

withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 20 });
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    class="shrink-0"
  >
    <template v-for="(shape, index) in ICONS[name]" :key="index">
      <path v-if="'d' in shape" :d="shape.d" />
      <circle v-else :cx="shape.cx" :cy="shape.cy" :r="shape.r" />
    </template>
  </svg>
</template>
