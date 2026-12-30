/// <reference types="astro/client" />

// Astro components are not TypeScript modules, so `tsc` needs this declaration
// to type check imports of `.astro` files.
declare module '*.astro' {
  const component: import('astro/runtime/server/index.js').AstroComponentFactory;
  export default component;
}
