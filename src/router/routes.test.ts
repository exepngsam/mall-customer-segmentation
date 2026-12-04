import { describe, expect, it } from 'vitest';
import { LANDING_PATH, METHODOLOGY_PATH, WORKSPACE_ROUTES, parseHashRoute } from './routes';

describe('hash route parsing', () => {
  it('defaults empty or root hash to landing page', () => {
    expect(parseHashRoute('')).toBe(LANDING_PATH);
    expect(parseHashRoute('#')).toBe(LANDING_PATH);
    expect(parseHashRoute('#/')).toBe(LANDING_PATH);
  });

  it('recognizes /methodology route', () => {
    expect(parseHashRoute('#/methodology')).toBe(METHODOLOGY_PATH);
  });

  it('maps /workspace to /workspace/overview', () => {
    expect(parseHashRoute('#/workspace')).toBe('/workspace/overview');
  });

  it('recognizes all 9 workspace routes', () => {
    expect(WORKSPACE_ROUTES).toHaveLength(9);
    for (const route of WORKSPACE_ROUTES) {
      expect(parseHashRoute(`#${route.path}`)).toBe(route.path);
    }
  });

  it('falls back unknown routes to landing page', () => {
    expect(parseHashRoute('#/unknown/route')).toBe(LANDING_PATH);
  });
});
