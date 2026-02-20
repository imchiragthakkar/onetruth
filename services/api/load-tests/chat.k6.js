/**
 * GS-066 — Chat load test
 * run: k6 run load-tests/chat.k6.js
 *
 * Targets: p99 < 500ms, error rate < 0.5%, no message loss
 */
import http from 'k6/http'
import { check, sleep } from 'k6'
import { Rate, Trend } from 'k6/metrics'

const errorRate = new Rate('chat_errors')
const msgLatency = new Trend('chat_msg_latency_ms', true)

export const options = {
    stages: [
        { duration: '30s', target: 20 },  // warm-up
        { duration: '3m', target: 100 },  // sustained load
        { duration: '30s', target: 0 },  // ramp-down
    ],
    thresholds: {
        'http_req_duration': ['p(99)<500'],
        'http_req_failed': ['rate<0.005'],
        'chat_errors': ['rate<0.005'],
        'chat_msg_latency_ms': ['p(99)<500'],
    },
}

const BASE_URL = __ENV.API_URL || 'http://localhost:3000'
const TOKEN = __ENV.API_TOKEN || 'load-test-token'
const headers = {
    'Authorization': `Bearer ${TOKEN}`,
    'Content-Type': 'application/json',
}

export function setup() {
    // Create a shared session for load test
    const res = http.post(`${BASE_URL}/sessions`, JSON.stringify({ locale: 'en' }), { headers })
    check(res, { 'session created': r => r.status === 201 })
    return { sessionId: res.json('id') }
}

export default function (data) {
    const { sessionId } = data
    const start = Date.now()

    const res = http.post(
        `${BASE_URL}/sessions/${sessionId}/messages`,
        JSON.stringify({ content: `Load test message ${__VU}-${__ITER}` }),
        { headers }
    )

    const latency = Date.now() - start
    msgLatency.add(latency)
    errorRate.add(res.status !== 200 && res.status !== 201)

    check(res, {
        'status is 200': r => r.status === 200 || r.status === 201,
        'has response': r => !!r.json('reply'),
        'latency < 1s': () => latency < 1000,
    })

    sleep(0.5)
}
