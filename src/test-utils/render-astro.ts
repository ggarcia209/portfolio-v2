import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

/**
 * Render an Astro component to an HTML string with the container API.
 *
 * Keeps the experimental `astro/container` import in one place, so tests
 * render components without touching the unstable API directly.
 */
export async function renderAstro(
  component: AstroComponentFactory,
): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(component);
}
