import { spawn } from 'node:child_process';
import type { AgentRunOptions, AgentRunResult } from './agyAdapter.js';

import { getProfile } from './profiles.js';

export async function runCodex(options: AgentRunOptions): Promise<AgentRunResult> {
  const { model, effort, mode } = getProfile('codex');
  const sandboxMode = options.mode === 'execute' ? mode : 'read-only';
  const args = ['exec', '--model', model, '--json', '--sandbox', sandboxMode, '--skip-git-repo-check'];

  if (effort) args.push('-c', 'model_reasoning_effort="' + effort + '"');

  if (options.workspacePath?.trim()) {
    args.push('-C', options.workspacePath.trim());
  }
  args.push('-');

  return new Promise((resolve, reject) => {
    const child = spawn('codex', args, {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: process.env,
    });

    let stdoutBuffer = '';
    let stderrText = '';
    let lastAgentMessage = '';
    let lastErrorMessage = '';
    let threadId: string | null = options.sessionId ?? null;
    let rawFallback = '';
    let aborted = false;

    const onAbort = () => {
      aborted = true;
      child.kill();
    };
    if (options.signal) {
      if (options.signal.aborted) {
        child.kill();
        reject(new Error('Đã hủy lượt của Codex'));
        return;
      }
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    const handleLine = (line: string) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const obj = JSON.parse(trimmed) as Record<string, unknown>;
        const evtType = String(obj.type ?? '');

        if (evtType === 'thread.started' && typeof obj.thread_id === 'string') {
          threadId = obj.thread_id;
          return;
        }

        if (evtType === 'item.started' || evtType === 'turn.started') {
          const item = obj.item as Record<string, unknown> | undefined;
          if (item?.type === 'command_execution') {
            options.onStatus?.('Codex đang kiểm tra workspace');
          } else if (item?.type === 'reasoning') {
            options.onStatus?.('Codex đang suy nghĩ');
          }
          return;
        }

        if (evtType === 'item.completed') {
          const item = obj.item as Record<string, unknown> | undefined;
          if (item?.type === 'agent_message' && typeof item.text === 'string') {
            lastAgentMessage = item.text;
            options.onDelta?.(lastAgentMessage);
          }
          return;
        }

        if (evtType === 'agent_message' && typeof obj.text === 'string') {
          lastAgentMessage = obj.text;
          options.onDelta?.(lastAgentMessage);
          return;
        }

        if (evtType === 'error' || evtType === 'turn.failed') {
          const message = typeof obj.message === 'string' ? obj.message : (obj.error as { message?: string } | undefined)?.message;
          if (typeof message === 'string') {
            try {
              const nested = JSON.parse(message) as { error?: { message?: string } };
              lastErrorMessage = nested.error?.message || message;
            } catch {
              lastErrorMessage = message;
            }

          }
          return;
        }

        if (typeof obj.message === 'string') {
          lastAgentMessage = obj.message;
          options.onDelta?.(lastAgentMessage);
        }
      } catch {
        rawFallback = rawFallback ? `${rawFallback}\n${trimmed}` : trimmed;
      }
    };

    child.stdout.on('data', (chunk: Buffer) => {
      stdoutBuffer += chunk.toString('utf8');
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() ?? '';
      for (const line of lines) handleLine(line);
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderrText += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      options.signal?.removeEventListener('abort', onAbort);
      reject(new Error(`Không gọi được codex CLI: ${err.message}`));
    });

    child.on('close', (code) => {
      options.signal?.removeEventListener('abort', onAbort);
      if (stdoutBuffer.trim()) handleLine(stdoutBuffer);

      if (aborted) {
        reject(new Error('Đã dừng lượt của Codex'));
        return;
      }

      const text = (lastAgentMessage || rawFallback).trim();
      if (!text && lastErrorMessage) {
        reject(new Error(`Codex báo lỗi: ${lastErrorMessage}`));
        return;
      }
      if (code !== 0 && !text) {
        reject(new Error(`codex trả về mã lỗi ${code}: ${stderrText.trim() || 'Không có output'}`));
        return;
      }

      resolve({
        text: text || '(Codex không trả lời nội dung nào)',
        sessionId: threadId,
      });
    });

    child.stdin.write(options.prompt, 'utf8');
    child.stdin.end();
  });
}
