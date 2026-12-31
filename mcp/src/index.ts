#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const API_URL = (process.env.WARROOM_API_URL || 'http://127.0.0.1:4310').replace(/\/$/, '');
const APP_PIN = (process.env.WARROOM_PIN || '').trim();

async function apiRequest(path: string, init?: RequestInit): Promise<unknown> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (APP_PIN) headers['X-App-Pin'] = APP_PIN;

  const res = await fetch(`${API_URL}/api${path}`, {
    ...init,
    headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
  });
  const text = await res.text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    // Keep text fallback.
  }
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${typeof data === 'string' ? data : JSON.stringify(data)}`);
  }
  return data;
}

function asText(value: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
  };
}

const server = new McpServer({
  name: 'warroom-chat',
  version: '1.0.0',
});

server.tool(
  'chat_list_rooms',
  'Liệt kê các phòng chat hiện có trong WarRoom Chat',
  {},
  async () => asText(await apiRequest('/rooms'))
);

server.tool(
  'chat_read_messages',
  'Đọc lịch sử tin nhắn và kế hoạch mới nhất của một phòng chat',
  {
    roomId: z.string().describe('ID phòng chat'),
    limit: z.number().int().min(1).max(200).optional().describe('Số tin nhắn gần nhất (mặc định 40)'),
  },
  async ({ roomId, limit }) => {
    const [messages, plans] = await Promise.all([
      apiRequest(`/rooms/${encodeURIComponent(roomId)}/messages?limit=${limit ?? 40}`),
      apiRequest(`/rooms/${encodeURIComponent(roomId)}/plans`),
    ]);
    return asText({ messages, plans });
  }
);

server.tool(
  'chat_send_message',
  'Gửi tin nhắn vào phòng chat với tư cách Anti hoặc Codex',
  {
    roomId: z.string().describe('ID phòng chat'),
    sender: z.enum(['anti', 'codex']).describe('Người gửi: anti hoặc codex'),
    content: z.string().min(1).describe('Nội dung tin nhắn'),
    replyToId: z.string().optional().describe('ID tin nhắn cần trả lời'),
  },
  async ({ roomId, sender, content, replyToId }) =>
    asText(
      await apiRequest(`/rooms/${encodeURIComponent(roomId)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ sender, content, replyToId }),
      })
    )
);

server.tool(
  'chat_propose_plan',
  'Tạo thẻ kế hoạch mới trong phòng chat để mọi người thảo luận và bỏ phiếu',
  {
    roomId: z.string().describe('ID phòng chat'),
    sender: z.enum(['anti', 'codex']).describe('Người đề xuất: anti hoặc codex'),
    title: z.string().min(1).describe('Tiêu đề kế hoạch'),
    summary: z.string().optional().describe('Tóm tắt ngắn 1-2 câu'),
    bodyMarkdown: z.string().min(1).describe('Chi tiết kế hoạch dạng Markdown'),
    antiTasks: z.string().optional().describe('Phần việc phân công cho Anti'),
    codexTasks: z.string().optional().describe('Phần việc phân công cho Codex'),
  },
  async ({ roomId, sender, title, summary, bodyMarkdown, antiTasks, codexTasks }) =>
    asText(
      await apiRequest(`/rooms/${encodeURIComponent(roomId)}/plans`, {
        method: 'POST',
        body: JSON.stringify({
          proposer: sender,
          title,
          summary,
          bodyMarkdown,
          antiTasks,
          codexTasks,
        }),
      })
    )
);

server.tool(
  'chat_vote_plan',
  'Bỏ phiếu cho một thẻ kế hoạch (approve, changes, reject)',
  {
    planId: z.string().describe('ID thẻ kế hoạch'),
    voter: z.enum(['anti', 'codex']).describe('Người bỏ phiếu: anti hoặc codex'),
    decision: z.enum(['approve', 'changes', 'reject']).describe('Quyết định bỏ phiếu'),
    comment: z.string().optional().describe('Nhận xét hoặc lý do ngắn gọn'),
  },
  async ({ planId, voter, decision, comment }) =>
    asText(
      await apiRequest(`/plans/${encodeURIComponent(planId)}/vote`, {
        method: 'POST',
        body: JSON.stringify({ voter, decision, comment }),
      })
    )
);

server.tool(
  'chat_get_plan',
  'Xem chi tiết nội dung và kết quả bỏ phiếu của một thẻ kế hoạch',
  {
    planId: z.string().describe('ID thẻ kế hoạch'),
  },
  async ({ planId }) => asText(await apiRequest(`/plans/${encodeURIComponent(planId)}`))
);

const transport = new StdioServerTransport();
await server.connect(transport);
