// A small MCP server for the MCP Gateway screenshots. It lists the same tools as
// TykTechnologies/tyk-mock-mcp-server, the server that the MCP pages use. It
// only answers discovery requests: a tools/call request returns an empty result.
import http from 'node:http';

const VERSIONS = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26'];
// Sorted by name, like the reply of the real server.
const tools = [
  ['get_users', "Retrieve mock users with optional filtering by role and active status"],
  ['create_user', "Create a new mock user with name, email, and optional role"],
  ['update_user', "Update an existing user's information (name, email, role, or active status)"],
  ['delete_user', "Delete a user by their ID"],
  ['get_posts', "Retrieve blog posts with optional filtering by author and status"],
  ['create_post', "Create a new blog post with title, content, author, and optional status"],
  ['get_products', "Browse product catalog with optional filtering by category and price range"],
  ['process_order', "Process a mock order for a product with specified quantity"],
  ['get_analytics', "Generate analytics data for various metrics (users, posts, orders, revenue)"],
  ['generate_report', "Generate business reports (sales, users, inventory) in specified format"],
  ['validate_email', "Validate email address format using regex"],
  ['generate_uuid', "Generate a new UUID v4"],
  ['format_date', "Format dates in various formats (iso, rfc3339, unix, custom)"],
  ['get_anything', "Echo back request data in httpbin.org/anything format with real HTTP request metadata"],
  ['slow_response', "Respond after a configurable delay. Useful for testing gateway timeout behaviour with MCP tool calls."],
]
  .map(([name, description]) => ({ name, description, inputSchema: { type: 'object', properties: {} } }))
  .sort((a, b) => a.name.localeCompare(b.name));

const serverInfo = { name: 'mock-mcp-server', version: '1.0.0' };
const capabilities = { tools: {} };

function result(method, params) {
  switch (method) {
    case 'initialize':
      return { protocolVersion: VERSIONS.includes(params?.protocolVersion) ? params.protocolVersion : VERSIONS[1], capabilities, serverInfo };
    case 'server/discover':
      return { resultType: 'complete', supportedVersions: VERSIONS, capabilities, serverInfo, ttlMs: 0, cacheScope: 'private' };
    case 'tools/list':
      return { resultType: 'complete', tools, ttlMs: 0, cacheScope: 'private' };
    case 'tools/call':
      return { resultType: 'complete', content: [] };
    case 'ping':
      return {};
  }
}

http
  .createServer(async (req, res) => {
    if (req.method !== 'POST') return res.writeHead(req.url === '/health' ? 200 : 405).end();
    let body = '';
    for await (const chunk of req) body += chunk;
    const { id, method, params } = JSON.parse(body);
    console.log(method, req.headers['mcp-protocol-version'] ?? '');
    if (id === undefined) return res.writeHead(202).end();
    const r = result(method, params);
    const reply = r ? { jsonrpc: '2.0', id, result: r } : { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } };
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(reply));
  })
  .listen(7878);
