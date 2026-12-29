// The team room's chat on Pi Roam's own conversation parts: `Transcript` draws the conversation (people's messages
// with their images and attachments, answers, member reports and notes, tool cards, queued messages and the live
// answer) and `SessionComposer` the field below it (file picker, paste and drag-drop attachments, mentions, the model
// and thinking pickers, Stop, and the draft kept per device). The Trae look's task pills and artifact cards cannot be
// mixed into the built-in transcript's rows, so they stand in a compact strip above the composer for the team
// assistant's chat.

import { Notice } from "@earendil-works/elanor-react";
import { lastName, type SessionId } from "@earendil-works/pi-roam/v1";
import { AgentConversation, SessionPresence } from "@earendil-works/pi-roam/v1/sessions";
import {
	DescriptionIcon,
	ErrorLine,
	NotAvailable,
	SmartToyIcon,
	useHeld,
	useMessages,
	usePreHold,
} from "@earendil-works/pi-roam/v1/web";
import { useMainConversation, useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import {
	AttachDrop,
	preHoldSessionComposer,
	type Quote,
	SessionComposer,
	type SessionComposerHandle,
	Transcript,
	TranscriptDock,
	useMarkRead,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Artifact, TaskId } from "../contract.ts";
import { messages } from "../messages.ts";
import { artifactKey } from "./activity.ts";
import styles from "./agent-team.module.css";
import type { ComposerSeed, TaskView } from "./model.ts";

/** A hold reading no member: the conversation's feed alone says when Send is there. */
const NO_READ = [] as const;

/** The chat of one session's main conversation: the built-in transcript, the team's task strip and the built-in composer. */
export function ConversationChat({
	session,
	mode,
	tasks,
	onOpenTask,
	seed,
	className,
}: {
	readonly session: SessionId;
	readonly mode: "assistant" | "member";
	readonly tasks?: readonly TaskView[] | undefined;
	readonly onOpenTask?: ((task: TaskId) => void) | undefined;
	readonly seed?: ComposerSeed | null | undefined;
	readonly className?: string | undefined;
}) {
	const mainHold = useMainConversation(session);
	const main = mainHold.kind === "ready" ? mainHold.main : undefined;
	const agent = useSessionAgent(session, NO_READ);
	// The same feed the transcript and the composer hold (`useHeld`): it tells when Send is granted, so Quote, Pick a
	// model and the composer are offered only to a reader who may write.
	const feed = useHeld(AgentConversation, main === undefined ? undefined : { session, conversation: main }, NO_READ);
	const writes = feed.kind === "ready" && feed.held.can.send !== undefined;
	// Showing the session is being here: the built-in chat-mode decision counts this reader in its presence.
	useHeld(SessionPresence, { session }, NO_READ);
	const { onShown, error: markError } = useMarkRead(session);
	// Hold the choice and the models ahead while the feed loads, as the session frame does.
	const preHold = usePreHold();
	useEffect(() => {
		if (main !== undefined) preHoldSessionComposer(preHold, session, main);
	}, [preHold, session, main]);
	const composer = useRef<SessionComposerHandle | null>(null);
	const pendingSeed = useRef<ComposerSeed | null>(null);
	const appliedSeed = useRef<number | null>(null);
	// "Chat" buttons seed the draft and focus the field; a new nonce seeds again. A seed asked before the composer
	// mounted is kept until its handle arrives.
	const attachComposer = useCallback((handle: SessionComposerHandle | null) => {
		composer.current = handle;
		const pending = pendingSeed.current;
		if (handle === null || pending === null || appliedSeed.current === pending.nonce) return;
		appliedSeed.current = pending.nonce;
		handle.fill(pending.text);
	}, []);
	useEffect(() => {
		if (seed === null || seed === undefined) return;
		pendingSeed.current = seed;
		const handle = composer.current;
		if (handle === null || appliedSeed.current === seed.nonce) return;
		appliedSeed.current = seed.nonce;
		handle.fill(seed.text);
	}, [seed]);
	const quote = useCallback((quoted: Quote) => composer.current?.quote(quoted), []);
	const pickModel = useCallback(() => composer.current?.pickModel(), []);
	if (mainHold.kind === "failed") return <ErrorLine text={mainHold.error} />;
	if (mainHold.kind === "unavailable") return <NotAvailable />;
	if (agent.kind === "failed") return <ErrorLine text={agent.error} />;
	if (agent.kind === "unavailable") return <NotAvailable />;
	return (
		<AttachDrop to={composer}>
			<div
				className={className === undefined ? styles.chat : `${styles.chat} ${className}`}
				data-agent-team-chat-session={session}
			>
				{markError === undefined ? null : (
					<Notice.Root className={styles.chatNotice} data-notice="warning" semantic="warning">
						<Notice.Icon />
						<Notice.Title>{markError}</Notice.Title>
					</Notice.Root>
				)}
				<Transcript
					conversation={main}
					onPickModel={writes ? pickModel : undefined}
					onQuote={writes ? quote : undefined}
					onShown={onShown}
					session={session}
				/>
				<TranscriptDock>
					{mode === "assistant" ? <ChatExtras onOpenTask={onOpenTask} session={session} tasks={tasks} /> : null}
					{writes && main !== undefined ? (
						<SessionComposer
							conversation={main}
							key={`${session}/${main}`}
							ref={attachComposer}
							session={session}
						/>
					) : null}
				</TranscriptDock>
			</div>
		</AttachDrop>
	);
}

/** One item of the strip above the composer: a dispatched task or one of its artifacts. */
type ChatExtra =
	| {
			readonly kind: "task";
			readonly key: string;
			readonly at: number;
			readonly rank: number;
			readonly task: TaskView;
	  }
	| {
			readonly kind: "file";
			readonly key: string;
			readonly at: number;
			readonly rank: number;
			readonly task: TaskView;
			readonly artifact: Artifact;
	  };

/**
 * The Trae look's task pills and artifact cards, in the order the old timeline placed them, kept as a compact strip
 * above the composer: the built-in transcript's rows are the transcript plugin's own and take no extra rows.
 */
function ChatExtras({
	session,
	tasks,
	onOpenTask,
}: {
	readonly session: SessionId;
	readonly tasks?: readonly TaskView[] | undefined;
	readonly onOpenTask?: ((task: TaskId) => void) | undefined;
}) {
	const { t } = useMessages(messages);
	const extras = useMemo<readonly ChatExtra[]>(() => {
		const out: ChatExtra[] = [];
		for (const task of tasks ?? []) {
			if (task.assistantSession !== session) continue;
			out.push({ kind: "task", key: `t:${task.id}`, at: task.createdAt, rank: 1, task });
			task.artifacts.forEach((artifact, index) => {
				out.push({
					kind: "file",
					key: `f:${task.id}:${index}`,
					at: task.updatedAt,
					rank: 2,
					task,
					artifact,
				});
			});
		}
		return out.sort((a, b) => a.at - b.at || a.rank - b.rank);
	}, [tasks, session]);
	if (extras.length === 0) return null;
	return (
		<div className={styles.chatExtras} data-agent-team-extras="">
			{extras.map((item) =>
				item.kind === "task" ? (
					<button
						key={item.key}
						type="button"
						className={styles.taskPill}
						data-agent-team-pill={item.task.id}
						title={t("openTask")}
						onClick={() => onOpenTask?.(item.task.id)}
					>
						<span className={styles.pillIcon} aria-hidden="true">
							<SmartToyIcon />
						</span>
						<span className={styles.pillText}>
							{item.task.memberName}: {item.task.title}
						</span>
						<span className={styles.pillDot} data-status={item.task.status} aria-hidden="true" />
					</button>
				) : (
					<button
						key={item.key}
						type="button"
						className={styles.fileCard}
						data-agent-team-file={item.artifact.path}
						title={t("openTask")}
						onClick={() => onOpenTask?.(item.task.id)}
					>
						<span className={styles.fileIcon} aria-hidden="true">
							<DescriptionIcon />
						</span>
						<span className={styles.fileName}>{lastName(item.artifact.path)}</span>
						<span className={styles.fileMeta}>
							{item.task.memberName} · {t(artifactKey(item.artifact.action))}
						</span>
					</button>
				),
			)}
		</div>
	);
}
