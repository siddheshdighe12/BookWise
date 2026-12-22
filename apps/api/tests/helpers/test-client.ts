import http from 'http';
import { Readable, PassThrough } from 'stream';
import { Express } from 'express';

export interface TestRequestOptions {
  method?: string;
  url: string;
  headers?: Record<string, string>;
  cookies?: Record<string, string>;
  body?: any;
}

export interface TestResponse<T = any> {
  status: number;
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  cookies: Record<string, string>;
  body: T;
  rawBody: string;
}

export function createTestClient(app: any) {
  return async function dispatch<T = any>(options: TestRequestOptions): Promise<TestResponse<T>> {
    return new Promise((resolve, reject) => {
      const method = (options.method || 'GET').toUpperCase();
      let payloadString = '';

      // Normalize all headers to lowercase matching Node.js http.IncomingMessage behavior
      const headers: Record<string, string> = {
        host: 'localhost:5000',
        accept: 'application/json',
      };

      if (options.headers) {
        for (const [key, value] of Object.entries(options.headers)) {
          if (value !== undefined && value !== null) {
            headers[key.toLowerCase()] = String(value);
          }
        }
      }

      if (options.cookies) {
        headers['cookie'] = Object.entries(options.cookies)
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
          .join('; ');
      }

      if (options.body !== undefined && options.body !== null) {
        if (typeof options.body === 'object') {
          payloadString = JSON.stringify(options.body);
          if (!headers['content-type']) {
            headers['content-type'] = 'application/json';
          }
        } else {
          payloadString = String(options.body);
        }
        headers['content-length'] = String(Buffer.byteLength(payloadString));
      }

      // Create a mocked Readable stream simulating HTTP incoming message
      const req = new Readable({
        read() {},
      }) as any;

      // Create a proper Stream-compatible socket matching Node 20 end-of-stream requirements
      const socket = new PassThrough() as any;
      socket.remoteAddress = '127.0.0.1';
      socket.encrypted = false;
      socket.address = () => ({ address: '127.0.0.1', family: 'IPv4', port: 5000 });

      Object.assign(req, {
        method,
        url: options.url,
        headers,
        rawHeaders: Object.entries(headers).flat(),
        httpVersion: '1.1',
        httpVersionMajor: 1,
        httpVersionMinor: 1,
        connection: socket,
        socket: socket,
      });

      const res = new http.ServerResponse(req) as any;
      let rawBody = '';

      res.write = (chunk: any) => {
        if (chunk) rawBody += chunk.toString();
        return true;
      };

      res.end = (chunk: any) => {
        if (chunk) rawBody += chunk.toString();

        const responseHeaders = res.getHeaders();
        const cookies: Record<string, string> = {};

        const rawCookies = responseHeaders['set-cookie'];
        if (rawCookies) {
          const cookieList = Array.isArray(rawCookies) ? rawCookies : [rawCookies];
          for (const c of cookieList) {
            const parts = c.split(';')[0].split('=');
            if (parts.length >= 2) {
              cookies[decodeURIComponent(parts[0].trim())] = decodeURIComponent(parts.slice(1).join('='));
            }
          }
        }

        let parsedBody: any = rawBody;
        try {
          parsedBody = JSON.parse(rawBody);
        } catch {
          // Keep raw string if not JSON
        }

        resolve({
          status: res.statusCode,
          statusCode: res.statusCode,
          headers: responseHeaders,
          cookies,
          body: parsedBody,
          rawBody,
        });
      };

      try {
        app(req, res);

        if (payloadString) {
          req.push(payloadString);
        }
        req.push(null);
      } catch (err) {
        reject(err);
      }
    });
  };
}

