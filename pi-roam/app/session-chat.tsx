// A session's main conversation in a pane of the Agent Team app: its transcript over its composer, the built-in
// parts (the transcript plugin's), so a reader watches the team assistant or a member work and can write to it.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { ErrorLine, NotAvailable, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import {
	AttachDrop,
	type Quote,
	SessionComposer,
	type SessionComposerHandle,
	Transcript,
	TranscriptDock,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { useCallback, useRef } from "react";
import styles from "./agent-team.module.css";

/** A hold reading no member: the feed's Send alone gives the composer. */
const NO_READ = [] as const;

/** Session `session`'s main conversation: its transcript and, for a reader with Send, its composer. */
export function SessionChat({
	session,
	className,
}: {
	readonly session: SessionId;
	readonly className?: string | undefined;
}) {
	const composer = useRef<SessionComposerHandle>(null);
	const mainHold = useMainConversation(session);
	const main = mainHold.kind === "ready" ? mainHold.main : undefined;
	const feed = useHeld(AgentConversation, main === undefined ? undefined : { session, conversation: main }, NO_READ);
	const writes = feed.kind === "ready" && feed.held.can.send !== undefined;
	const quote = useCallback((quoted: Quote) => composer.current?.quote(quoted), []);
	const pickModel = useCallback(() => composer.current?.pickModel(), []);
	if (mainHold.kind === "failed") return <ErrorLine text={mainHold.error} />;
	if (mainHold.kind === "unavailable") return <NotAvailable />;
	return (
		<AttachDrop to={composer}>
			<div className={className ?? styles.sessionChat} data-agent-team-session={session}>
				<Transcript
					conversation={main}
					onPickModel={writes ? pickModel : undefined}
					onQuote={writes ? quote : undefined}
					session={session}
				/>
				<TranscriptDock>
					{/* Keyed by its conversation: what one composer showed never shows in another's. */}
					{writes && main !== undefined ? (
						<SessionComposer conversation={main} key={main} ref={composer} session={session} />
					) : null}
				</TranscriptDock>
			</div>
		</AttachDrop>
	);
}
