// Screenshot for ai-management/ai-studio/chat-interface.mdx and configuration.mdx (chat UI)
import { test } from '@playwright/test';
import { studioEnv, ensureStudioAdmin, ensureOpenAiSecret, ensureChatRoom, studioShot } from '../../lib/ai-studio-shot';

const QUESTION = 'Explain in simple words what Tyk Streams is';
const ANSWER = `## Tyk Streams explained simply

Tyk Streams is a feature of the Tyk API Gateway that lets you work with real-time, event-driven data instead of only request-response APIs.

### Key features

1. **Real-time data delivery**: get information as events happen
2. **Built into Tyk Gateway**: no separate systems or tools to run
3. **Protocol support**: works with Kafka, WebSockets, and Server-Sent Events (SSE)
4. **Protocol translation**: convert between formats, for example Kafka messages to WebSocket messages
5. **Authentication and security**: uses the same security features as other Tyk APIs`;

test('chat interface with a conversation', async ({ page }) => {
  await ensureStudioAdmin(page);
  await ensureOpenAiSecret(page);
  await ensureChatRoom(page);

  // Show a fixed conversation instead of calling a model.
  await page.route(/\/common\/chat-sessions\/[^/]+\/messages\/v2/, (route) =>
    route.fulfill({
      json: {
        has_more: false,
        session_id: '00000000-0000-4000-8000-000000000001',
        messages: [
          { id: '1', role: 'user', parts: [{ type: 'text', text: QUESTION }], created_at: '2026-12-01T09:00:00Z' },
          { id: '2', role: 'assistant', parts: [{ type: 'text', text: ANSWER }], created_at: '2026-12-01T09:00:05Z' },
        ],
      },
    }),
  );
  await page.goto(`${studioEnv.url}/chat/1`);
  await page.waitForLoadState('networkidle');
  await page.getByText('Tyk Streams explained simply').first().waitFor();
  await studioShot(page, 'ai-studio/chat-interface-ui');
});
