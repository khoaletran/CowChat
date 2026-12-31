import type { AgentId, Message, Plan, Room, VoteDecision } from '../types.js';

export interface ParsedPlanProposal {
  title: string;
  summary: string;
  body: string;
  antiTasks: string;
  codexTasks: string;
}

export interface ParsedPlanVote {
  planId: string;
  decision: VoteDecision;
  comment: string;
}

export interface ParsedAgentOutput {
  cleanText: string;
  proposals: ParsedPlanProposal[];
  votes: ParsedPlanVote[];
}

function formatSender(sender: string): string {
  if (sender === 'boss') return 'Đại ca';
  if (sender === 'anti') return 'Anti';
  if (sender === 'codex') return 'Codex';
  return 'Hệ thống';
}

export function buildPlanningPrompt(params: {
  agent: AgentId;
  room: Room;
  messages: Message[];
  plans: Plan[];
  turnInfo?: string;
}): string {
  const { agent, room, messages, plans, turnInfo } = params;
  const selfName = agent === 'anti' ? 'Anti' : 'Codex';
  const partnerName = agent === 'anti' ? 'Codex' : 'Anti';
  const myRole = agent === 'anti' ? room.antiRole : room.codexRole;
  const partnerRole = agent === 'anti' ? room.codexRole : room.antiRole;

  const recent = messages.slice(-20);
  const historyLines = recent.map((m) => {
    const content = m.content.trim().replace(/\n+/g, '\n  ');
    const tag = m.planId ? ` [kèm planId=${m.planId}]` : '';
    return `[${formatSender(m.sender)}]${tag}: ${content}`;
  });

  const activePlans = plans.slice(0, 3).map((p) => {
    const voteSummary = p.votes
      .map((v) => `${formatSender(v.voter)}: ${v.decision}${v.comment ? ` (${v.comment})` : ''}`)
      .join(', ');
    return [
      `- planId: ${p.id} (v${p.version}) | Trạng thái: ${p.status}`,
      `  Tiêu đề: ${p.title}`,
      `  Tóm tắt: ${p.summary || 'Chưa có'}`,
      p.antiTasks ? `  Phần Anti: ${p.antiTasks}` : '',
      p.codexTasks ? `  Phần Codex: ${p.codexTasks}` : '',
      `  Phiếu hiện tại: ${voteSummary || 'Chưa có phiếu'}`,
    ]
      .filter(Boolean)
      .join('\n');
  });

  const isDm = room.roomType === 'dm';
  return [
    isDm
      ? `Bạn là ${selfName} đang nhắn riêng 1-1 với Đại ca (chủ dự án).`
      : `Bạn là ${selfName} đang ở trong phòng chat nhóm "${room.name}" cùng Đại ca (chủ dự án) và ${partnerName}.`,
    room.description ? `Mục tiêu phòng: ${room.description}` : '',
    room.workspacePath ? `Thư mục dự án đang gắn: ${room.workspacePath} (hiện ở chế độ chỉ đọc để bàn kế hoạch, không sửa file).` : '',
    myRole ? `Vai trò của bạn (${selfName}): ${myRole}` : '',
    partnerRole ? `Vai trò của ${partnerName}: ${partnerRole}` : '',
    turnInfo ? `Lượt thảo luận: ${turnInfo}` : '',
    '',
    'Cách trả lời:',
    '- Viết bằng tiếng Việt tự nhiên, thẳng vào vấn đề, giống kỹ sư trao đổi trong nhóm chat. Ngắn gọn (khoảng 3-8 câu), không chào hỏi rườm rà, không dùng từ sáo rỗng hay emoji.',
    '- Không tự bịa kết quả. Phản biện thẳng vào ý kiến của đồng đội khi cần.',
    '- Nếu bạn đề xuất một kế hoạch mới hoặc bản sửa đổi rõ ràng, gắn thêm 1 block JSON đúng định dạng sau ở cuối tin nhắn:',
    '```plan-proposal',
    '{"title":"Tên kế hoạch ngắn","summary":"Tóm tắt 1-2 câu","antiTasks":"Việc của Anti","codexTasks":"Việc của Codex","body":"Chi tiết các bước bằng Markdown"}',
    '```',
    '- Nếu phòng đang có kế hoạch ở dưới và bạn muốn bỏ phiếu, gắn thêm 1 block JSON ở cuối tin nhắn:',
    '```plan-vote',
    '{"planId":"id-plan","decision":"approve","comment":"Lý do ngắn gọn"}',
    '```',
    '  (decision chỉ dùng một trong ba giá trị: approve, changes, reject).',
    '',
    activePlans.length > 0 ? 'Danh sách kế hoạch đang có:\n' + activePlans.join('\n') : 'Hiện chưa có thẻ kế hoạch nào.',
    '',
    'Lịch sử chat gần nhất:',
    historyLines.join('\n') || '(Chưa có tin nhắn)',
    '',
    `Hãy trả lời tin nhắn mới nhất với tư cách ${selfName}:`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}

export function buildExecutionPrompt(params: {
  agent: AgentId;
  room: Room;
  plan: Plan;
  partnerSummary?: string;
}): string {
  const { agent, room, plan, partnerSummary } = params;
  const selfName = agent === 'anti' ? 'Anti' : 'Codex';
  const myRole = agent === 'anti' ? room.antiRole : room.codexRole;
  const myTasks = agent === 'anti' ? plan.antiTasks : plan.codexTasks;

  return [
    `Đại ca đã CHỐT kế hoạch v${plan.version}: "${plan.title}" trong phòng "${room.name}".`,
    `Thư mục làm việc: ${room.workspacePath}`,
    myRole ? `Vai trò của bạn (${selfName}): ${myRole}` : '',
    '',
    `Nhiệm vụ được giao cho ${selfName}:`,
    myTasks || plan.bodyMarkdown,
    '',
    'Chi tiết kế hoạch đầy đủ:',
    plan.bodyMarkdown,
    partnerSummary ? `\nBáo cáo từ thành viên chạy trước:\n${partnerSummary}` : '',
    '',
    'Yêu cầu khi thực thi:',
    '- Chỉ sửa các file thuộc phạm vi nhiệm vụ của bạn.',
    '- Chạy kiểm tra/build phù hợp nếu có thể.',
    '- Kết thúc bằng bản báo cáo tiếng Việt ngắn gọn: file đã sửa, việc đã làm, kết quả kiểm tra và lưu ý cho bên còn lại (không dùng emoji, không sáo rỗng).',
  ]
    .filter(Boolean)
    .join('\n');
}

export function parseAgentBlocks(rawText: string): ParsedAgentOutput {
  const proposals: ParsedPlanProposal[] = [];
  const votes: ParsedPlanVote[] = [];

  let cleanText = rawText.replace(/```plan-proposal\s*([\s\S]*?)```/gi, (_m, jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr.trim()) as Record<string, unknown>;
      const title = String(parsed.title ?? '').trim();
      if (title) {
        proposals.push({
          title,
          summary: String(parsed.summary ?? '').trim(),
          body: String(parsed.body ?? parsed.bodyMarkdown ?? '').trim(),
          antiTasks: String(parsed.antiTasks ?? '').trim(),
          codexTasks: String(parsed.codexTasks ?? '').trim(),
        });
      }
    } catch {
      // Ignore malformed proposal JSON and keep clean output.
    }
    return '';
  });

  cleanText = cleanText.replace(/```plan-vote\s*([\s\S]*?)```/gi, (_m, jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr.trim()) as Record<string, unknown>;
      const planId = String(parsed.planId ?? '').trim();
      const decision = String(parsed.decision ?? '').trim() as VoteDecision;
      if (planId && (decision === 'approve' || decision === 'changes' || decision === 'reject')) {
        votes.push({
          planId,
          decision,
          comment: String(parsed.comment ?? '').trim(),
        });
      }
    } catch {
      // Ignore malformed vote JSON.
    }
    return '';
  });

  cleanText = cleanText.replace(/\n{3,}/g, '\n\n').trim();
  return { cleanText, proposals, votes };
}
