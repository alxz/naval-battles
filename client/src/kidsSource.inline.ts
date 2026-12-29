// KID-1: the single-file test build only (vite.test.config.ts): the guide travels inside the one HTML file and is opened from memory.
import page from '../public/kids-intro/index.html?raw';

let url = '';

export function kidsPage(): string {
  url ||= URL.createObjectURL(new Blob([page], { type: 'text/html;charset=utf-8' }));
  return url;
}
