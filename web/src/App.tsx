import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatWindow } from './components/ChatWindow';
import { PinGate } from './components/PinGate';
import { PlanDetailModal } from './components/PlanDetailModal';
import { RightPanel } from './components/RightPanel';
import { Sidebar } from './components/Sidebar';
import { api, createWsUrl } from './lib/api';
import type {
  AgentId,
  HealthInfo,
  Message,
  Plan,
  ReactionKind,
  Room,
  VoteDecision,
  WsEvent,
} from './types';

export default function App() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('warroom_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [locked, setLocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messagesByRoom, setMessagesByRoom] = useState<Record<string, Message[]>>({});
  const [plansByRoom, setPlansByRoom] = useState<Record<string, Plan[]>>({});
  const [typingByRoom, setTypingByRoom] = useState<
    Record<string, Partial<Record<AgentId, { isTyping: boolean; statusText?: string }>>>
  >({});

  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');
  const [detailPlan, setDetailPlan] = useState<Plan | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('warroom_theme', dark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [dark]);

  const showError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra';
    setErrorBanner(msg);
    setTimeout(() => setErrorBanner(''), 4000);
  };

  const loadHealth = useCallback(async () => {
    try {
      const info = await api.health();
      setHealth(info);
    } catch {
      // ignore health probe errors
    }
  }, []);

  const loadRoomData = useCallback(async (roomId: string) => {
    try {
      const [msgRes, planRes] = await Promise.all([
        api.listMessages(roomId),
        api.listPlans(roomId),
      ]);
      setMessagesByRoom((prev) => ({ ...prev, [roomId]: msgRes.messages }));
      setPlansByRoom((prev) => ({ ...prev, [roomId]: planRes.plans }));
    } catch (err) {
      showError(err);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      await loadHealth();
      const { rooms: list } = await api.listRooms();
      setLocked(false);
      setRooms(list);
      if (list.length > 0) {
        const firstId = activeRoomId && list.some((r) => r.id === activeRoomId) ? activeRoomId : list[0].id;
        setActiveRoomId(firstId);
        await loadRoomData(firstId);
      }
      setReady(true);
    } catch (err) {
      if ((err as Error & { status?: number }).status === 401) {
        setLocked(true);
        setReady(true);
      } else {
        showError(err);
        setReady(true);
      }
    }
  }, [activeRoomId, loadHealth, loadRoomData]);

  useEffect(() => {
    void bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // WebSocket live sync
  useEffect(() => {
    if (!ready || locked) return;
    let cancelled = false;
    let reconnectTimer: number | undefined;

    const connect = () => {
      if (cancelled) return;
      const ws = new WebSocket(createWsUrl());
      wsRef.current = ws;

      ws.onmessage = (evt) => {
        try {
          const event = JSON.parse(String(evt.data)) as WsEvent;
          if (event.type === 'message:new') {
            setMessagesByRoom((prev) => {
              const current = prev[event.roomId] ?? [];
              if (current.some((m) => m.id === event.message.id)) return prev;
              return { ...prev, [event.roomId]: [...current, event.message] };
            });
            setRooms((prev) =>
              prev.map((r) =>
                r.id === event.roomId
                  ? {
                      ...r,
                      lastMessage: event.message.content,
                      lastMessageAt: event.message.createdAt,
                      lastSender: event.message.sender,
                    }
                  : r
              )
            );
          } else if (event.type === 'message:delta') {
            setMessagesByRoom((prev) => {
              const current = prev[event.roomId] ?? [];
              return {
                ...prev,
                [event.roomId]: current.map((m) =>
                  m.id === event.messageId ? { ...m, content: event.content } : m
                ),
              };
            });
          } else if (event.type === 'message:done') {
            setMessagesByRoom((prev) => {
              const current = prev[event.roomId] ?? [];
              return {
                ...prev,
                [event.roomId]: current.map((m) => (m.id === event.message.id ? event.message : m)),
              };
            });
            setRooms((prev) =>
              prev.map((r) =>
                r.id === event.roomId
                  ? {
                      ...r,
                      lastMessage: event.message.content,
                      lastMessageAt: event.message.createdAt,
                      lastSender: event.message.sender,
                    }
                  : r
              )
            );
          } else if (event.type === 'reaction:updated') {
            setMessagesByRoom((prev) => {
              const current = prev[event.roomId] ?? [];
              return {
                ...prev,
                [event.roomId]: current.map((m) =>
                  m.id === event.messageId ? { ...m, reactions: event.reactions } : m
                ),
              };
            });
          } else if (event.type === 'agent:typing') {
            setTypingByRoom((prev) => ({
              ...prev,
              [event.roomId]: {
                ...(prev[event.roomId] ?? {}),
                [event.agent]: { isTyping: event.isTyping, statusText: event.statusText },
              },
            }));
          } else if (event.type === 'plan:created') {
            setPlansByRoom((prev) => {
              const current = prev[event.roomId] ?? [];
              if (current.some((p) => p.id === event.plan.id)) return prev;
              return { ...prev, [event.roomId]: [event.plan, ...current] };
            });
          } else if (event.type === 'plan:updated' || event.type === 'vote:updated') {
            setPlansByRoom((prev) => {
              const current = prev[event.roomId] ?? [];
              const exists = current.some((p) => p.id === event.plan.id);
              const next = exists
                ? current.map((p) => (p.id === event.plan.id ? event.plan : p))
                : [event.plan, ...current];
              return { ...prev, [event.roomId]: next };
            });
            setDetailPlan((prev) => (prev && prev.id === event.plan.id ? event.plan : prev));
          } else if (event.type === 'debate:state') {
            setRooms((prev) =>
              prev.map((r) =>
                r.id === event.roomId
                  ? {
                      ...r,
                      debateStatus: event.state.status,
                      currentTurn: event.state.currentTurn,
                      maxTurns: event.state.maxTurns,
                      activeAgent: event.state.activeAgent,
                    }
                  : r
              )
            );
          } else if (event.type === 'room:updated') {
            setRooms((prev) => {
              const exists = prev.some((r) => r.id === event.room.id);
              return exists
                ? prev.map((r) => (r.id === event.room.id ? { ...r, ...event.room } : r))
                : [event.room, ...prev];
            });
          } else if (event.type === 'room:deleted') {
            setRooms((prev) => prev.filter((r) => r.id !== event.roomId));
            setActiveRoomId((curr) => (curr === event.roomId ? null : curr));
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (!cancelled) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [ready, locked]);

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--bg)] text-[14px] text-[var(--text-secondary)]">
        Đang tải WarRoom Chat
      </div>
    );
  }

  if (locked) {
    return <PinGate onUnlocked={() => void bootstrap()} />;
  }

  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null;
  const activeMessages = activeRoom ? messagesByRoom[activeRoom.id] ?? [] : [];
  const activePlans = activeRoom ? plansByRoom[activeRoom.id] ?? [] : [];
  const activeTyping = activeRoom ? typingByRoom[activeRoom.id] ?? {} : {};

  const handleSelectRoom = (roomId: string) => {
    setActiveRoomId(roomId);
    setMobileView('chat');
    if (!messagesByRoom[roomId]) {
      void loadRoomData(roomId);
    }
  };

  const handleCreateRoom = async (payload: {
    name: string;
    description: string;
    workspacePath: string;
    antiRole: string;
    codexRole: string;
    maxTurns: number;
  }) => {
    try {
      const { room } = await api.createRoom(payload);
      setRooms((prev) => [room, ...prev]);
      setActiveRoomId(room.id);
      setMobileView('chat');
      await loadRoomData(room.id);
    } catch (err) {
      showError(err);
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      await api.deleteRoom(roomId);
      setRooms((prev) => {
        const next = prev.filter((r) => r.id !== roomId);
        if (activeRoomId === roomId) {
          setActiveRoomId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (err) {
      showError(err);
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--bg)]">
      {errorBanner && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[var(--reject)] px-4 py-2 text-[13px] font-medium text-white">
          {errorBanner}
        </div>
      )}

      {/* Left Sidebar */}
      <div className={`${mobileView === 'list' ? 'flex w-full' : 'hidden'} md:flex md:w-auto`}>
        <Sidebar
          rooms={rooms}
          activeRoomId={activeRoom?.id ?? null}
          dark={dark}
          onToggleTheme={() => setDark((d) => !d)}
          onSelectRoom={handleSelectRoom}
          onCreateRoom={handleCreateRoom}
          onDeleteRoom={handleDeleteRoom}
        />
      </div>

      {/* Center Chat */}
      <div className={`${mobileView === 'chat' ? 'flex flex-1' : 'hidden'} min-w-0 md:flex md:flex-1`}>
        {activeRoom ? (
          <ChatWindow
            room={activeRoom}
            messages={activeMessages}
            plans={activePlans}
            typing={activeTyping}
            onBackMobile={() => setMobileView('list')}
            onToggleRightPanel={() => setShowRightPanel((v) => !v)}
            onSendMessage={async (content, replyToId) => {
              try {
                await api.sendMessage(activeRoom.id, content, replyToId);
              } catch (err) {
                showError(err);
              }
            }}
            onReact={async (messageId: string, kind: ReactionKind) => {
              try {
                await api.toggleReaction(messageId, kind);
              } catch (err) {
                showError(err);
              }
            }}
            onCreatePlan={async (payload) => {
              try {
                await api.createPlan(activeRoom.id, payload);
              } catch (err) {
                showError(err);
              }
            }}
            onVote={async (planId: string, decision: VoteDecision, comment: string) => {
              try {
                await api.votePlan(planId, decision, comment);
              } catch (err) {
                showError(err);
              }
            }}
            onFinalize={async (planId: string, status: 'approved' | 'rejected') => {
              try {
                await api.finalizePlan(planId, status);
              } catch (err) {
                showError(err);
              }
            }}
            onDispatch={async (planId: string, order: 'codex-first' | 'anti-first') => {
              try {
                await api.dispatchPlan(planId, order);
              } catch (err) {
                showError(err);
              }
            }}
            onOpenPlanDetail={(plan) => setDetailPlan(plan)}
            onStartDebate={async (maxTurns) => {
              try {
                await api.startDebate(activeRoom.id, maxTurns, 'anti');
              } catch (err) {
                showError(err);
              }
            }}
            onPauseDebate={async () => {
              try {
                await api.pauseDebate(activeRoom.id);
              } catch (err) {
                showError(err);
              }
            }}
            onStopDebate={async () => {
              try {
                await api.stopDebate(activeRoom.id);
              } catch (err) {
                showError(err);
              }
            }}
            onTriggerAgent={async (agent) => {
              try {
                await api.triggerAgent(activeRoom.id, agent);
              } catch (err) {
                showError(err);
              }
            }}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center text-[14px] text-[var(--text-muted)]">
            Chọn hoặc tạo một phòng để bắt đầu
          </div>
        )}
      </div>

      {/* Right Panel */}
      {activeRoom && showRightPanel && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/35 lg:static lg:z-auto lg:bg-transparent">
          <div className="h-full w-full max-w-[320px] lg:w-auto">
            <RightPanel
              key={activeRoom.id}
              room={activeRoom}
              plans={activePlans}
              health={health}
              onClose={() => setShowRightPanel(false)}
              onOpenPlanDetail={(plan) => setDetailPlan(plan)}
              onUpdateRoom={async (patch) => {
                try {
                  const { room } = await api.updateRoom(activeRoom.id, patch);
                  setRooms((prev) => prev.map((r) => (r.id === room.id ? { ...r, ...room } : r)));
                } catch (err) {
                  showError(err);
                }
              }}
              onRefreshHealth={loadHealth}
            />
          </div>
        </div>
      )}

      {detailPlan && (
        <PlanDetailModal plan={detailPlan} onClose={() => setDetailPlan(null)} />
      )}
    </div>
  );
}
