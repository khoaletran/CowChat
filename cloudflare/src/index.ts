import type { Env } from './BridgeHub.js';
export { BridgeHub } from './BridgeHub.js';

export default {
  fetch(request: Request, env: Env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/') || path === '/bridge' || path === '/ws')
      return env.BRIDGE_HUB.getByName('home').fetch(request);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
