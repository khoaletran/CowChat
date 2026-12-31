import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { getSetting, setSetting } from '../db.js';
import type { AgentId } from '../types.js';

interface Profile { model: string; effort: string; mode: string }
interface Model { id: string; name: string; efforts: string[]; effortMode?: 'suffix' | 'flag' }
const modes = { anti: ['accept-edits', 'plan', 'auto'], codex: ['workspace-write', 'read-only'] };
const levels = ['none', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'];
const flagEfforts = ['low', 'medium', 'high', 'xhigh', 'max'];
const defaultCodex = process.env.COWCHAT_CODEX_MODEL?.trim() || 'gpt-6.1-terra';

export function usesEffortFlag(modelId: string): boolean {
  return modelId.includes('orchestrator');
}

function defaults(agent: AgentId): Profile {
  return { model: agent === 'anti' ? '' : defaultCodex, effort: '', mode: modes[agent][0] };
}

export function getProfile(agent: AgentId): Profile {
  const saved = getSetting('profile.' + agent);
  return saved ? JSON.parse(saved) : defaults(agent);
}

let antiCache: { expires: number; models: Model[] } | undefined;
async function antiModels(): Promise<Model[]> {
  if (antiCache && antiCache.expires > Date.now()) return antiCache.models;
  const { stdout } = await promisify(execFile)('agy', ['models'], { windowsHide: true, timeout: 15000 });
  const grouped = new Map<string, Model>();
  for (const line of stdout.split(/\r?\n/)) {
    const [slug, label] = line.trim().split('\t');
    if (!label || !/^[\w.-]+$/.test(slug)) continue;
    const level = levels.find(l => slug.endsWith('-' + l) && label.toLowerCase().endsWith('(' + l + ')'));
    const id = level ? slug.slice(0, -level.length - 1) : slug;
    const name = level ? label.replace(/\s*\(\w+\)$/, '') : label;
    const model = grouped.get(id) ?? { id, name, efforts: [] as string[] };
    if (level) model.efforts.push(level);
    grouped.set(id, model);
  }
  if (!grouped.size) throw new Error('Không đọc được danh sách model của Anti.');
  const models = [...grouped.values()];
  models.forEach((m) => {
    if (m.efforts.length > 0) {
      m.effortMode = 'suffix';
      m.efforts.sort((a, b) => levels.indexOf(a) - levels.indexOf(b));
    } else {
      m.effortMode = 'flag';
      m.efforts = [...flagEfforts];
    }
  });
  antiCache = { expires: Date.now() + 300000, models };
  return models;
}

async function codexModels(): Promise<Model[]> {
  const { stdout } = await promisify(execFile)('codex', ['debug', 'models'], {
    windowsHide: true, timeout: 15000, maxBuffer: 8 * 1024 * 1024,
  });
  const data = JSON.parse(stdout) as {
    models: { slug: string; visibility: string; supported_reasoning_levels: { effort: string }[] }[]
  };
  return data.models.filter(m => m.visibility === 'list' && /^gpt-[\w.-]+$/.test(m.slug))
    .map(m => ({ id: m.slug, name: m.slug, efforts: m.supported_reasoning_levels.map(l => l.effort).filter(e => levels.includes(e)) }));
}

export async function profileOptions(agent: AgentId) {
  let models: Model[] = [];
  let warning = '';
  try {
    models = await (agent === 'anti' ? antiModels() : codexModels());
    if (!models.length) throw new Error();
  } catch {
    warning = 'Chưa tải được danh sách model. Đóng và mở lại hồ sơ để thử lại.';
  }
  const fallback = defaults(agent);
  if (!models.some(m => m.id === fallback.model)) {
    models.unshift({ id: fallback.model, name: fallback.model || 'Theo cài đặt Anti', efforts: [] });
  }
  return { profile: getProfile(agent), defaults: fallback, modes: modes[agent], models, warning };
}

export async function saveProfile(agent: AgentId, input: Partial<Profile> | null) {
  const { models, modes } = await profileOptions(agent);
  const { model, effort, mode } = input ?? {};
  const selected = models.find(m => m.id === model);
  if (!selected || !mode || !modes.includes(mode) || typeof effort !== 'string') return false;
  if (
    !selected.efforts.includes(effort) &&
    !(effort === '' && (agent === 'codex' || !selected.efforts.length || selected.effortMode === 'flag'))
  ) return false;
  setSetting('profile.' + agent, JSON.stringify({ model, effort, mode }));
  return true;
}

