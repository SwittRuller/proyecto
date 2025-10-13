const API_BASE_URL = process.env.REACT_APP_API_URL;
const API_KEY = process.env.REACT_APP_API_KEY;

class ControlledHttpError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'ControlledHttpError';
    this.status = status;
    this.payload = payload;
  }
}

const notifyOutage = (response) => {
  const retryAfter = response.headers.get('Retry-After');
  const secs = retryAfter ? (isNaN(Number(retryAfter)) ? Math.max(0, Math.ceil((Date.parse(retryAfter) - Date.now()) / 1000)) : Number(retryAfter)) : 30;
  const until = Date.now() + secs * 1000;
  const reason = response.status === 429 ? 'rate-limit' : 'service-unavailable';
  window.dispatchEvent(new CustomEvent('app:outage', { detail: { until, reason } }));
};

class AuthService {
  // Hacer login
  async login(email, password) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Error en el login');
      }

      // Obtener el texto crudo primero
      const responseText = await response.text();

      // Parsear el JSON
      const data = JSON.parse(responseText);

      // Guardar refresh token si viene
      if (data.refreshToken) {
        localStorage.setItem('refreshToken', data.refreshToken);
      }

      return data;
    } catch (error) {
      console.error('Error en login:', error);
      throw error;
    }
  }

  // Verificar token actual
  async verifyToken() {
    const token = localStorage.getItem('token');
    if (!token) {
      throw new Error('No hay token');
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/verify`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'x-api-key': API_KEY,
        },
      });

      if (!response.ok) {
        const error = new Error('Token inválido');
        error.status = response.status;
        throw error;
      }

      const data = await response.json();
      return data;

    } catch (error) {
      console.error('Error verificando token:', error);
      throw error;
    }
  }

  // Renovar token usando refresh token
  async refreshToken() {
    const refreshToken = localStorage.getItem('refreshToken');

    if (!refreshToken) {
      const error = new Error('No hay refresh token disponible');
      error.status = 401;
      error.isAuthError = true;
      throw error;
    }

    try {

      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': API_KEY,
        },
        body: JSON.stringify({ refreshToken })
      });


      if (!response.ok) {
        const error = new Error(`Error renovando token: ${response.status} ${response.statusText}`);
        error.status = response.status;

        if (response.status === 401) {
          error.isAuthError = true;
          localStorage.removeItem('refreshToken');
        }

        throw error;
      }

      const data = await response.json();

      // Actualizar access token
      localStorage.setItem('token', data.token);

      // Actualizar refresh token si viene uno nuevo
      if (data.refreshToken) {
        localStorage.setItem('refreshToken', data.refreshToken);
      }

      return data;
    } catch (error) {
      console.error('Error renovando token:', error);

      if (error.status === 401 || error.isAuthError) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
      }

      throw error;
    }
  }


  // Hacer peticiones autenticadas
  async authenticatedRequest(url, options = {}) {
    const inFlight = this.__inFlight || (this.__inFlight = new Map());
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const parseRetryAfter = (h) => {
      if (!h) return null;
      const n = Number(h);
      if (!Number.isNaN(n)) return n * 1000;
      const ts = Date.parse(h);
      return Number.isNaN(ts) ? null : Math.max(0, ts - Date.now());
    };
    const bodyToKey = (b) => {
      if (!b) return "";
      if (typeof FormData !== "undefined" && b instanceof FormData) return "[[FormData]]";
      if (typeof b === "string") return b;
      try { return JSON.stringify(b); } catch { return "[[UnserializableBody]]"; }
    };

    const token = localStorage.getItem('token');
    const finalUrl = /^https?:\/\//i.test(url) ? url : `${API_BASE_URL}${url}`;

    const headers = {
      'x-api-key': API_KEY,
      ...(options.headers || {}),
    };
    const config = { ...options, headers };
    const isFormData = typeof FormData !== 'undefined' && (options.body instanceof FormData);
    // Solo poner application/json cuando realmente hay body a serializar
    if (!isFormData && !headers['Content-Type'] && config.body != null) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) headers.Authorization = `Bearer ${token}`;


    const method = (config.method || 'GET').toUpperCase();
    const dedupeEnabled = options.dedupe !== false;
    const key = `${method} ${finalUrl} :: ${bodyToKey(config.body)}`;

    if (dedupeEnabled && inFlight.has(key)) return inFlight.get(key).then(r => r.clone());

    const doFetchWithRetry = async () => {
      const maxRetries = Number.isInteger(options.maxRetries) ? options.maxRetries : 2;
      let attempt = 0;

      while (true) {
        let response = await fetch(finalUrl, config);

        // 401 -> intenta refresh una sola vez
        if (response.status === 401) {
          try {
            if (!this.__refreshPromise) {
              this.__refreshPromise = this.refreshToken().finally(() => { this.__refreshPromise = null; });
            }
            await this.__refreshPromise;
            const newToken = localStorage.getItem('token');
            const retryHeaders = { ...headers };
            if (newToken) retryHeaders.Authorization = `Bearer ${newToken}`;
            response = await fetch(finalUrl, { ...config, headers: retryHeaders });
          } catch (e) {
            localStorage.removeItem('token'); localStorage.removeItem('refreshToken');
            throw e;
          }
        }

        // 429 o 503 -> backoff y, si persiste, activa overlay global
        if (response.status === 429 || response.status === 503) {
          if (attempt >= maxRetries) {
            // Notifica overlay y devuelve error CONTROLADO (sin console.error)
            notifyOutage(response);
            throw new ControlledHttpError('OUTAGE', response.status, await safeJson(response));
          }
          const ra = parseRetryAfter(response.headers.get('Retry-After'));
          const base = ra != null ? ra : (500 * Math.pow(2, attempt)); // 500ms, 1s, 2s...
          const jitter = Math.floor(Math.random() * 300);
          await sleep(base + jitter);
          attempt++;
          continue;
        }

        return response;
      }
    };

    const safeJson = async (resp) => {
      try { return await resp.clone().json(); } catch { return null; }
    };

    try {
      const p = doFetchWithRetry();
      if (dedupeEnabled) inFlight.set(key, p);
      const resp = await p;
      return resp;
    } catch (error) {
      // 👇 Si fue cancelación, no lo loguees ni lo envuelvas
      if (error?.name === 'AbortError') {
        // Silencioso: el caller puede ignorarlo si quiere
        throw error; // (o return Promise.reject(error);)
      }

      if (error instanceof ControlledHttpError && (error.status === 429 || error.status === 503)) {
        // Silencioso: ya mostramos overlay en notifyOutage
        throw error;
      }

      if (process.env.NODE_ENV !== 'production') {
        console.error('Error en petición autenticada:', error);
      }
      throw error;
    } finally {
      if (dedupeEnabled) inFlight.delete(key);
    }
  }

  // Logout
  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
  }
}

const authService = new AuthService();
export default authService;