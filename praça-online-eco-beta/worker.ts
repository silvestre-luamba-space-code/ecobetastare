interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

const API_ORIGIN = 'https://ecobeta.silvestreluamba8.workers.dev';

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const requestUrl = new URL(request.url);

    if (requestUrl.pathname === '/api' || requestUrl.pathname.startsWith('/api/')) {
      const apiUrl = new URL(
        `${requestUrl.pathname}${requestUrl.search}`,
        API_ORIGIN,
      );
      return fetch(new Request(apiUrl, request));
    }

    return env.ASSETS.fetch(request);
  },
};
