import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { JSDOM } from 'jsdom';
import { createElement, act } from 'react';

test('production forms retain drafts after refreshed props, but reset when reopened or switched to another record', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true };
  const originals = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', plugins: [{
    name: 'production-form-fixtures', enforce: 'pre',
    resolveId(source, importer) {
      if (!importer?.includes('/production/components/')) return;
      if (source.endsWith('/FarmGoongMap')) return '\0production-map';
      if (source.endsWith('/staffService')) return '\0production-staff';
    },
    load(id) {
      if (id === '\0production-map') return 'export const FarmGoongMap = () => null;';
      if (id === '\0production-staff') return 'export const getFarmStaffList = async () => [];';
    },
  }] });
  let root;
  try {
    const { createRoot } = await import('react-dom/client');
    root = createRoot(document.getElementById('root'));
    const zone = { zoneId: 1, zoneName: 'Original zone', areaValue: 1000, areaUnit: 'm2', blocks: [] };
    const block = { blockId: 1, zoneId: 1, blockName: 'Original block', areaValue: 100, areaUnit: 'm2' };
    const cases = [
      ['ZoneModal', '#zone-name-input', () => ({ farmId: 1, mode: 'create', existingZones: [{ ...zone }] })],
      ['ZoneModal', '#zone-name-input', id => ({ farmId: 1, mode: 'edit', initialZone: { ...zone, zoneId: id, blocks: [] } })],
      ['BlockModal', '#block-name-input', () => ({ zoneId: 1, mode: 'create', availableZones: [{ ...zone }] })],
      ['BlockModal', '#block-name-input', id => ({ zoneId: 1, mode: 'edit', initialBlock: { ...block, blockId: id }, availableZones: [{ ...zone }] })],
      ['RecordConditionModal', '#cond-desc-input', id => ({ block: { ...block, blockId: id } })],
      ['AssignStaffModal', '#assign-notes-input', () => ({ farmId: 1, zoneId: 1, availableZones: [{ ...zone }] })],
    ];
    for (const [name, selector, props] of cases) {
      const { [name]: Component } = await server.ssrLoadModule(`/src/features/production/components/${name}.tsx`);
      const render = async (open, id = 1) => act(async () => root.render(createElement(Component, { ...props(id), isOpen: open, onClose() {}, onSuccess() {} })));
      await render(false);
      await render(true);
      const input = document.querySelector(selector);
      assert.ok(input, `${name} input exists`);
      const original = input.value;
      const prototype = input.tagName === 'TEXTAREA' ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype;
      await act(async () => {
        Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, 'Unfinished draft');
        input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
        input.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
      });
      // Parent background reload returns fresh objects/arrays for the same record.
      await render(true);
      assert.equal(document.querySelector(selector).value, 'Unfinished draft', `${name} preserves draft on refresh`);
      await render(false);
      await render(true);
      assert.equal(document.querySelector(selector).value, original, `${name} resets on explicit reopen`);
      if (name === 'RecordConditionModal' || props(1).mode === 'edit') {
        await render(true, 2);
        assert.equal(document.querySelector(selector).value, original, `${name} initializes another record`);
      }
    }
  } finally {
    if (root) await act(async () => root.unmount());
    await server.close();
    dom.window.close();
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
