import { spawn } from 'node:child_process';

import { getProfile, usesEffortFlag } from './profiles.js';

export interface AgentRunOptions {
  prompt: string;
  workspacePath?: string;
  sessionId?: string | null;
  mode: 'plan' | 'execute';
  signal?: AbortSignal;
  onDelta?: (text: string) => void;
  onStatus?: (status: string) => void;
}

export interface AgentRunResult {
  text: string;
  sessionId: string | null;
}

function extractAgyText(obj: Record<string, unknown>): string | null {
  if (typeof obj.delta === 'string') return obj.delta;
  if (typeof obj.text === 'string' && obj.type !== 'tool_use') return obj.text;
  if (typeof obj.result === 'string') return obj.result;
  if (typeof obj.response === 'string') return obj.response;
  if (typeof obj.content === 'string') return obj.content;
  if (Array.isArray(obj.content)) {
    const parts = obj.content
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).text === 'string') {
          return String((item as Record<string, unknown>).text);
        }
        return '';
      })
      .filter(Boolean);
    if (parts.length > 0) return parts.join('');
  }
  const message = obj.message as Record<string, unknown> | undefined;
  if (message) {
    if (typeof message.content === 'string') return message.content;
    if (Array.isArray(message.content)) {
      const parts = message.content
        .map((item) => {
          if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).text === 'string') {
            return String((item as Record<string, unknown>).text);
          }
          return '';
        })
        .filter(Boolean);
      if (parts.length > 0) return parts.join('');
    }
  }
  return null;
}

function extractSessionId(obj: Record<string, unknown>): string | null {
  const candidates = [obj.conversation_id, obj.conversationId, obj.session_id, obj.sessionId];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return null;
}

export async function runAgy(options: AgentRunOptions): Promise<AgentRunResult> {
  const { model, effort, mode } = getProfile('anti');
  const modelArgs: string[] = [];
  if (model && effort) {
    if (usesEffortFlag(model)) {
      modelArgs.push('--model', model, '--effort', effort);
    } else {
      modelArgs.push('--model', `${model}-${effort}`);
    }
  } else if (model) {
    modelArgs.push('--model', model);
  } else if (effort) {
    modelArgs.push('--effort', effort);
  }

  const args = [
    '--output-format',
    'stream-json',
    '--mode',
    options.mode === 'execute' ? mode : 'plan',
    ...modelArgs,
  ];

  if (options.workspacePath?.trim()) {
    args.push('--add-dir', options.workspacePath.trim());
  }
  if (options.sessionId?.trim()) {
    args.push('--conversation', options.sessionId.trim());
  }
  // Attach prompt directly to --print=... so agy never mistakes a subsequent flag for the prompt.
  args.push(`--print=${options.prompt}`);

  return new Promise((resolve, reject) => {
    const child = spawn('agy', args, {
      cwd: options.workspacePath?.trim() || undefined,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });

    let stdoutBuffer = '';
    let stderrText = '';
    let accumulated = '';
    let finalResultText = '';
    let resultError = '';
    let sessionId: string | null = options.sessionId ?? null;
    let rawFallback = '';
    let aborted = false;

    const onAbort = () => {
      aborted = true;
      child.kill();
    };
    if (options.signal) {
      if (options.signal.aborted) {
        child.kill();
        reject(new Error('Đã hủy lượt của Anti'));
        return;
      }
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    const handleLine = (line: string) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const obj = JSON.parse(trimmed) as Record<string, unknown>;
        const sid = extractSessionId(obj);
        if (sid) sessionId = sid;

        const evtType = String(obj.type ?? obj.event ?? '');
        if (evtType.includes('tool') || evtType.includes('thinking')) {
          options.onStatus?.('Anti đang đọc ngữ cảnh');
        }

        if (evtType === 'step_update') {
          const step = obj.step_update as { step_type?: string; text_delta?: string } | undefined;
          if (step?.step_type === 'agent_response' && typeof step.text_delta === 'string') {
            accumulated += step.text_delta;
            options.onDelta?.(accumulated);
          }
          return;
        }

        if (evtType === 'result' && obj.result && typeof obj.result === 'object') {
          const result = obj.result as Record<string, unknown>;
          sessionId = extractSessionId(result) ?? sessionId;
          if (result.status && result.status !== 'SUCCESS') {
            resultError = String(result.error_message || result.error || result.status);
            return;
          }
          finalResultText = extractAgyText(result)?.trim() || '';
          if (finalResultText) options.onDelta?.(finalResultText);
          return;
        }

        const extracted = extractAgyText(obj);
        if (extracted) {
          if (evtType === 'result' || evtType === 'final' || typeof obj.result === 'string' || typeof obj.response === 'string') {
            finalResultText = extracted;
            options.onDelta?.(extracted);
          } else if (typeof obj.delta === 'string') {
            accumulated += extracted;
            options.onDelta?.(accumulated);
          } else {
            // Avoid duplicating identical full assistant messages.
            if (extracted.length > accumulated.length && extracted.startsWith(accumulated)) {
              accumulated = extracted;
            } else if (!accumulated.includes(extracted)) {
              accumulated = accumulated ? `${accumulated}\n${extracted}` : extracted;
            }
            options.onDelta?.(accumulated);
          }
        }
      } catch {
        rawFallback = rawFallback ? `${rawFallback}\n${trimmed}` : trimmed;
        options.onDelta?.(rawFallback);
      }
    };

    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      stdoutBuffer += chunk;
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() ?? '';
      for (const line of lines) handleLine(line);
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderrText += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      options.signal?.removeEventListener('abort', onAbort);
      reject(new Error(`Không gọi được agy CLI: ${err.message}`));
    });

    child.on('close', (code) => {
      options.signal?.removeEventListener('abort', onAbort);
      if (stdoutBuffer.trim()) handleLine(stdoutBuffer);

      if (aborted) {
        reject(new Error('Đã dừng lượt của Anti'));
        return;
      }

      if (resultError) {
        reject(new Error('Anti báo lỗi: ' + resultError));
        return;
      }
      const text = (finalResultText || accumulated || rawFallback).trim();
      if (code !== 0 && !text) {
        reject(new Error(`agy trả về mã lỗi ${code}: ${stderrText.trim() || 'Không có output'}`));
        return;
      }

      if (!text) {
        reject(new Error(stderrText.trim() || 'Anti không trả về nội dung. Hãy thử lại.'));
        return;
      }
      resolve({
        text,
        sessionId,
      });
    });
  });
}
