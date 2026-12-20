// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { firstImage } from './VersionNotesDialog';

describe('firstImage', () => {
  it('takes a Markdown image out of the body', () => {
    const body = 'Intro\n![banner](https://example.com/b.png)\n## What is new\n- things';
    expect(firstImage(body)).toEqual({ url: 'https://example.com/b.png', without: 'Intro\n\n## What is new\n- things' });
  });

  it('takes an HTML image out of the body', () => {
    const body = '<img src="https://example.com/b.png" width="1280">\nDone';
    expect(firstImage(body)).toEqual({ url: 'https://example.com/b.png', without: '\nDone' });
  });

  it('is null when the body has no image', () => {
    expect(firstImage('## What is new\n- things')).toBeNull();
  });
});
