import type { Repo } from './db/repo';
import type { Orchestrator } from './game/orchestrator';
import { removeOrphanMedia } from './media';

export interface Services {
  repo: Repo;
  game: Orchestrator;
  /** Remove upload files that no question (in the bank or the running game) uses. */
  cleanupMedia: () => void;
}

export function createServices(repo: Repo, game: Orchestrator): Services {
  return {
    repo,
    game,
    cleanupMedia: () => {
      const keep = repo.referencedMedia();
      for (const q of Object.values(game.state?.content.questions ?? {})) {
        if (q.imagePath) keep.add(q.imagePath);
        if (q.audioPath) keep.add(q.audioPath);
      }
      removeOrphanMedia(keep);
    },
  };
}
