import { cliStatus } from "./cli";
import { getSecret, provider } from "./settings";

/** Everything the Claude setup panel needs. */
export function connectProps(fresh = false) {
  const stored = getSecret("anthropic_api_key");
  const fromEnv = !stored && !!(process.env.BETHEL_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
  return {
    provider: provider(),
    cli: cliStatus(fresh),
    apiStatus: fromEnv || !!stored,
    hint: stored ? `${stored.slice(0, 10)}…${stored.slice(-4)}` : null,
    fromEnv,
  };
}
