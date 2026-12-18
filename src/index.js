#!/usr/bin/env node
/**
 * Zero-dependency MCP stdio server for ST2's Apify Actors and RapidAPI Edge Micro-APIs.
 */
import readline from 'node:readline';
import { TOOLS, executeTool } from './tools.js';

const SERVER_INFO = {
  name: 'st2-mcp-server',
  version: '1.0.0',
};

const DEFAULT_PROTOCOL_VERSION = '2024-11-05';

/**
 * Write a JSON-RPC 2.0 response frame to stdout.
 * @param {unknown} payload
 */
function send(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

/**
 * Handle a single parsed JSON-RPC 2.0 message.
 * @param {{ jsonrpc?: string, id?: string | number | null, method?: string, params?: Record<string, unknown> }} msg
 */
async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  // Notifications have no id and expect no response.
  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === 'initialize') {
      const requestedVersion = typeof params?.protocolVersion === 'string'
        ? params.protocolVersion
        : DEFAULT_PROTOCOL_VERSION;
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: requestedVersion,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: SERVER_INFO,
        },
      });
      return;
    }

    if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      send({
        jsonrpc: '2.0',
        id,
        result: { tools: TOOLS },
      });
      return;
    }

    if (method === 'tools/call') {
      const name = params?.name;
      const args = (params?.arguments && typeof params.arguments === 'object') ? params.arguments : {};
      if (typeof name !== 'string' || !name) {
        send({
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: 'Invalid params: tool name is required' },
        });
        return;
      }
      try {
        const result = await executeTool(name, args);
        send({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: typeof result === 'string' ? result : JSON.stringify(result, null, 2),
              },
            ],
          },
        });
      } catch (toolErr) {
        send({
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [{ type: 'text', text: toolErr?.message || String(toolErr) }],
          },
        });
      }
      return;
    }

    send({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    send({
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err?.message || 'Internal error' },
    });
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const parsed = JSON.parse(trimmed);
    void handleMessage(parsed);
  } catch (err) {
    send({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: `Parse error: ${err?.message || 'Invalid JSON'}` },
    });
  }
});
