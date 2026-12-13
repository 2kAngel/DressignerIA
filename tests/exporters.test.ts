import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { exportPatternsAsSvg } from '../src/export/exporters';
import { generateGarmentPreset } from '../src/patterns/garmentPresets';
import { SIZE_PRESETS_BY_GENDER } from '../src/store/useStudioStore';

describe('exportPatternsAsSvg', () => {
  it('generates valid SVG XML with <path> elements for all pieces', async () => {
    let capturedBlob: Blob | null = null;
    let clickedDownload = '';

    const origDoc = globalThis.document;
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;

    (globalThis as unknown as { document: unknown }).document = {
      createElement: () => ({
        href: '',
        download: '',
        click() {
          clickedDownload = this.download;
        },
      }),
      body: {
        appendChild: () => {},
        removeChild: () => {},
      },
    };
    URL.createObjectURL = (blob: Blob | MediaSource) => {
      capturedBlob = blob as Blob;
      return 'blob:mock-url';
    };
    URL.revokeObjectURL = () => {};

    try {
      const { pieces } = generateGarmentPreset(
        'tshirt',
        SIZE_PRESETS_BY_GENDER.female.M,
        'female'
      );
      exportPatternsAsSvg(pieces, 'tshirt');

      assert.equal(clickedDownload, 'dressigner-tshirt-patrones.svg');
      assert.ok(capturedBlob, 'Expected Blob to be created');

      const svgText = await (capturedBlob as Blob).text();
      assert.ok(svgText.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
      assert.ok(svgText.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
      assert.ok(svgText.includes('viewBox="'));
      assert.ok(svgText.includes('</svg>'));

      const pathMatches = svgText.match(/<path\s+d="M\s+/g) ?? [];
      assert.equal(pathMatches.length, pieces.length);
      for (const p of pieces) {
        assert.ok(svgText.includes(`<g id="${p.id}">`), `Missing group for ${p.id}`);
      }
    } finally {
      (globalThis as unknown as { document: unknown }).document = origDoc;
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  });

  it('does nothing when pieces array is empty', () => {
    let called = false;
    const origCreateObjectURL = URL.createObjectURL;
    URL.createObjectURL = () => {
      called = true;
      return 'blob:unused';
    };
    try {
      exportPatternsAsSvg([], 'empty');
      assert.equal(called, false);
    } finally {
      URL.createObjectURL = origCreateObjectURL;
    }
  });
});
