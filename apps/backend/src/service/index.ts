import { health, type Probe } from "../modules/health/service.js";
import type { profileRepository } from "../modules/profile/repository.js";
import { requests } from "../observability/context.js";
import { HttpError } from "../errors/http.js";
import type { Config } from "../config.js";
export interface Dependencies {
  environment: string;
  origin: string;
  db: Probe;
  redis?: Probe;
  save: ReturnType<typeof profileRepository>;
}
export function services(deps: Dependencies, c: Config) {
  return {
    health: () =>
      health(
        deps.environment,
        deps.db,
        c.HEALTH_REDIS ? deps.redis : undefined,
        c.HEALTH_TIMEOUT_MS,
      ),
    saveProfile: (displayName: string) => {
      const identity = requests.getStore()?.identity;
      if (!identity) throw new HttpError(401);
      return deps.save(identity.userId, displayName);
    },
  };
}
export type Services = ReturnType<typeof services>;
