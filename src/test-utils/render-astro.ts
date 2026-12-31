import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

/** Props a component under test accepts, keyed by prop name. */
export type RenderProps = Record<string, unknown>;

/**
 * Render an Astro component to an HTML string with the container API.
 *
 * Keeps the experimental `astro/container` import in one place, so tests
 * render components without touching the unstable API directly. `props` is
 * optional and defaults to none, which is how pages render.
 */
export async function renderAstro(
  component: AstroComponentFactory,
  props?: RenderProps,
): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(component, { props: props ?? {} });
}
