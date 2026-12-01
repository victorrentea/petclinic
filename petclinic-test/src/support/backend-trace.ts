import {randomBytes} from 'crypto';
import {getTrace, tempoConfigFromEnv} from '../genseq/tempo-client';

// Asserting on what the backend DID, not only on what it answered: the test picks the W3C trace
// id itself and sends it as `traceparent`, so the OTel Java agent continues that very trace, and
// the test can then fetch exactly its own spans from Tempo — no time-window search, no guessing
// which trace was ours. Needs the backend started with the agent (Grafana/Tempo up first).

export interface Span {
  /** `service.name` of the process that emitted it: petclinic-backend, notification-service, … */
  service: string;
  name: string;
  kind: string;
  attributes: Record<string, string | number | boolean>;
}

export interface TraceContext {
  traceId: string;
  /** Header to put on the request whose backend work is to be inspected. */
  headers: {traceparent: string};
}

export function newTrace(): TraceContext {
  const traceId = randomBytes(16).toString('hex');
  const parentSpanId = randomBytes(8).toString('hex');
  return {traceId, headers: {traceparent: `00-${traceId}-${parentSpanId}-01`}};
}

const BACKEND = 'petclinic-backend';

/** The backend's own SERVER span — a booking's trace also holds notification-service's. */
export function backendServerSpan(spans: Span[]): Span {
  const server = spans.find(s => s.service === BACKEND && s.kind.endsWith('SERVER'));
  if (!server) {
    throw new Error(`no ${BACKEND} SERVER span among: ${spans.map(s => `${s.service}/${s.name}`).join(', ')}`);
  }
  return server;
}

/**
 * The trace's spans, once Tempo has the backend's SERVER span: export is batched and ingestion
 * lags, so it polls. Its child spans (JDBC, @WithSpan) end before the SERVER span does, and the
 * agent exports a batch at a time — so waiting for the SERVER span means the others are in too.
 */
export async function backendSpans(traceId: string, timeoutMs = 30_000): Promise<Span[]> {
  const cfg = tempoConfigFromEnv();
  const deadline = Date.now() + timeoutMs;
  let lastError = '';
  while (Date.now() < deadline) {
    try {
      const spans = flatten(await getTrace(cfg, traceId));
      if (spans.some(s => s.service === BACKEND && s.kind.endsWith('SERVER'))) {
        return spans;
      }
    } catch (e) {
      lastError = (e as Error).message;   // 404 until Tempo has ingested the trace
    }
    await new Promise(r => setTimeout(r, 1_000));
  }
  throw new Error(`trace ${traceId} has no backend SERVER span in Tempo after ${timeoutMs}ms ` +
    `(${lastError || 'no SERVER span'}) — was the backend started after Grafana, with the OTel agent?`);
}

/** The SQL a JDBC span ran, under either semconv name (the agent emits both: database/dup). */
export function sqlOf(span: Span): string {
  return String(span.attributes['db.query.text'] ?? span.attributes['db.statement'] ?? '');
}

export function httpStatusOf(span: Span): number | undefined {
  const status = span.attributes['http.response.status_code'] ?? span.attributes['http.status_code'];
  return status === undefined ? undefined : Number(status);
}

// Tempo answers in OTLP JSON: `batches` (older) or `resourceSpans`, each holding `scopeSpans`
// (or the pre-1.0 `instrumentationLibrarySpans`); attribute values are typed unions.
function flatten(trace: any): Span[] {
  const resources = trace?.batches ?? trace?.resourceSpans ?? [];
  return resources.flatMap((r: any) => {
    const service = String((r.resource?.attributes ?? [])
      .find((a: any) => a.key === 'service.name')?.value?.stringValue ?? '');
    const scopes = r.scopeSpans ?? r.instrumentationLibrarySpans ?? [];
    return scopes.flatMap((s: any) => (s.spans ?? []).map((span: any) => ({
      service,
      name: span.name,
      kind: String(span.kind ?? ''),
      attributes: Object.fromEntries((span.attributes ?? []).map((a: any) => [a.key, valueOf(a.value)])),
    })));
  });
}

function valueOf(v: any): string | number | boolean {
  if (v?.stringValue !== undefined) return v.stringValue;
  if (v?.intValue !== undefined) return Number(v.intValue);
  if (v?.doubleValue !== undefined) return v.doubleValue;
  if (v?.boolValue !== undefined) return v.boolValue;
  return JSON.stringify(v);
}
