import { describe, expect, it, vi } from 'vitest';
import { runInNewContext } from 'node:vm';
import { wireReviewCarousel } from '@/lib/review-widget-carousel';

describe('serialized review carousel', () => {
  it('updates pagination using browser timers without server timer bindings', () => {
    let onScroll: () => void = () => {};
    let scheduled: () => void = () => {};
    const dots: any = { children: [], innerHTML: '', appendChild(dot: any) { this.children.push(dot); } };
    const prev: any = {}, next: any = {}, nav: any = {};
    const track = { children: [{}, {}, {}], clientWidth: 300, scrollWidth: 928, scrollLeft: 0,
      scrollTo({ left }: { left: number }) { this.scrollLeft = left; onScroll(); },
      addEventListener(_event: string, callback: () => void) { onScroll = callback; } };
    const elements: any = { '.list': track, '.nav': nav, '.dots': dots, '.prev': prev, '.next': next };
    const box = { getAttribute: () => null, setAttribute: vi.fn(), querySelector: (selector: string) => elements[selector] };
    const window = { matchMedia: () => ({ matches: true }), addEventListener: vi.fn(),
      clearTimeout: vi.fn(), setTimeout: vi.fn((callback: () => void) => { scheduled = callback; return 1; }) };
    const browser = { root: { querySelectorAll: () => [box] }, window,
      getComputedStyle: () => ({ getPropertyValue: () => '1' }),
      document: { createElement: () => ({ attributes: {} as Record<string, string>, setAttribute(key: string, value: string) { this.attributes[key] = value; } }) } };
    // No free setTimeout/clearTimeout bindings exist in this customer-page context.
    runInNewContext(`(${String(wireReviewCarousel)})(root)`, browser);
    expect(prev.disabled).toBe(true);
    expect(next.disabled).toBe(false);
    next.onclick(); scheduled();
    expect(window.clearTimeout).toHaveBeenCalled();
    expect(window.setTimeout).toHaveBeenCalledWith(expect.any(Function), 80);
    expect(dots.children[1].attributes['aria-current']).toBe('true');
    next.onclick(); scheduled();
    expect(next.disabled).toBe(true);
    prev.onclick(); scheduled();
    expect(dots.children[1].attributes['aria-current']).toBe('true');
    dots.children[0].onclick(); scheduled();
    expect(prev.disabled).toBe(true);
  });
});
