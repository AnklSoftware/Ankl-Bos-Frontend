/**
 * [ANKL] Home launch helpers.
 *
 * Every "launch into chat" action on the Home routes to the chat composer via the
 * existing URL-prompt contract that `hooks/Input/useQueryParams.ts` already honours:
 *   /c/new?prompt=<text>[&submit=true][&agent_id=<id>]
 * The composer stages `prompt` (or `q`), auto-submits when `submit=true`, and injects
 * an `agent_id` as the acting agent. The Home never computes anything — it only hands
 * a starter composition to the orchestrator, which runs it under the viewer's auth.
 */
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/** One launch request: a starter prompt, optional acting specialist, auto-submit. */
export interface LaunchOptions {
  /** Starter prompt text dropped into the composer. */
  prompt: string;
  /**
   * The specialist to act as. Passed through as `agent_id` for the composer.
   *
   * TODO(acting_agent): the fork's composer resolves `agent_id` against the LibreChat
   * agent registry, while the ANKL roster is keyed by brief id (payroll/hr/finance/…).
   * Until the registry carries those ids (or the composer accepts an `acting_agent`
   * param that maps to a brief), passing the brief id is best-effort: if it does not
   * resolve, the chat still opens with the starter prompt, and the orchestrator infers
   * the specialist from the prompt text (which names the specialist explicitly). The
   * clean path is a core/registry change — tracked, not hacked here.
   */
  agentId?: string;
  /** When true, the composer auto-submits the prompt instead of just prefilling it. */
  submit?: boolean;
}

/** Build the `/c/new?…` URL the composer understands. */
export function buildLaunchUrl({ prompt, agentId, submit }: LaunchOptions): string {
  const params = new URLSearchParams();
  params.set('prompt', prompt);
  if (submit) {
    params.set('submit', 'true');
  }
  if (agentId) {
    // [ANKL] acting specialist — see LaunchOptions.agentId TODO.
    params.set('agent_id', agentId);
  }
  return `/c/new?${params.toString()}`;
}

/** Returns a stable `launch(options)` that navigates into a fresh chat. */
export function useHomeLaunch() {
  const navigate = useNavigate();
  return useCallback(
    (options: LaunchOptions) => {
      navigate(buildLaunchUrl(options));
    },
    [navigate],
  );
}
