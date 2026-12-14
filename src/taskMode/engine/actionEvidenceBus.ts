import type { TaskActionEvidenceType } from '../../types/taskMode';

export interface ActionEvidenceEvent {
  actionType: TaskActionEvidenceType;
  summary: string;
  entityIds: string[];
  environmentId: string;
}

type ActionEvidenceListener = (event: ActionEvidenceEvent) => void;
const listeners = new Set<ActionEvidenceListener>();

/**
 * Lightweight local event bus decoupling domain mutations in useAppStore from
 * attempt-scoped assessment action evidence recording in useTaskModeStore.
 */
export function subscribeTaskActionEvidence(listener: ActionEvidenceListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitTaskActionEvidence(event: ActionEvidenceEvent): void {
  if (!event.environmentId.startsWith('task-attempt:')) return;
  for (const listener of Array.from(listeners)) {
    try {
      listener(event);
    } catch {
      // Never interfere with normal accounting store execution
    }
  }
}
