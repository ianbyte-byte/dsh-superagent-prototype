// The team room's chat, drawn the Trae AgentTeam way: user messages in green-tinted bubbles on the right, assistant
// answers in light-overlay bubbles on the left (the first after a person's message quotes it as "回复：…"), member
// reports as titled bubbles, task pills where the team assistant dispatched a task, compact file cards for artifacts,
// and the rounded composer. The timeline is built from the session's committed entries, its live document (the
// streaming answer) and the team's tasks.

import { Markdown } from "@earendil-works/elanor-markdown/react";
import { lastName, type SessionId, uuidv7 } from "@earendil-works/pi-roam/v1";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	ArrowUpwardIcon,
	type ConversationView,
	DescriptionIcon,
	ErrorLine,
	type Held,
	type LiveState,
	NotAvailable,
	SmartToyIcon,
	StopCircleIcon,
	useAction,
	useHeld,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffect, useMemo, useRef, useState } from "react";
import type { TaskId } from "../contract.ts";
import { messages } from "../messages.ts";
import { artifactKey, formatClock } from "./activity.ts";
import styles from "./agent-team.module.css";
import type { ComposerSeed, TaskView } from "./model.ts";
import { buildTimeline, type ChatItem, messageText } from "./timeline.ts";

/** What a chat reads of its conversation: the view alone (Send and Stop come from its grants). */
const VIEW_READ = ["view"] as const;

/** What a chat's hold gives when it is ready. */
type FeedHeld = Held<typeof AgentConversation, typeof VIEW_READ>;

/** The chat of one session's main conversation, with the Trae-style bubbles, task pills, file cards and composer. */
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
	const { t } = useMessages(messages);
	const mainHold = useMainConversation(session);
	const main = mainHold.kind === "ready" ? mainHold.main : undefined;
	const feed = useHeld(AgentConversation, main === undefined ? undefined : { session, conversation: main }, VIEW_READ);
	const view = feed.kind === "ready" ? (feed.held.data.view as ConversationView | null) : null;
	const send = feed.kind === "ready" ? feed.held.can.send : undefined;
	const stop = feed.kind === "ready" ? feed.held.can.stop : undefined;
	const live = view?.docs["pi.live"] as unknown as LiveState | undefined;
	const busy = live?.run !== undefined;
	const streaming = live?.generation?.message === undefined ? "" : messageText(live.generation.message.content).trim();
	const items = useMemo(() => buildTimeline({ view, tasks, mode, session }), [view, tasks, mode, session]);
	const scrollRef = useRef<HTMLDivElement>(null);
	// Follow the newest message as the list grows or the answer streams.
	// biome-ignore lint/correctness/useExhaustiveDependencies: the scroll follows the content, not the refs read.
	useEffect(() => {
		const element = scrollRef.current;
		if (element !== null) element.scrollTop = element.scrollHeight;
	}, [items.length, streaming.length, busy]);
	if (mainHold.kind === "failed") return <ErrorLine text={mainHold.error} />;
	if (mainHold.kind === "unavailable") return <NotAvailable />;
	if (feed.kind === "failed") return <ErrorLine text={feed.error} />;
	if (feed.kind === "unavailable") return <NotAvailable />;
	return (
		<div
			className={className === undefined ? styles.chat : `${styles.chat} ${className}`}
			data-agent-team-chat-session={session}
		>
			<div className={styles.chatScroll} ref={scrollRef}>
				<div className={styles.chatList}>
					{items.map((item) => (
						<ChatRow item={item} key={item.key} onOpenTask={onOpenTask} />
					))}
					{streaming !== "" ? (
						<AssistantBubble text={streaming} writing />
					) : busy ? (
						<div className={styles.rowAssistant}>
							<div className={styles.bubbleAssistant}>
								<span className={styles.thinking}>{t("thinking")}</span>
							</div>
						</div>
					) : null}
				</div>
			</div>
			<ChatComposer
				busy={busy}
				placeholder={mode === "assistant" ? t("chatPlaceholder") : t("memberChatPlaceholder")}
				seed={seed}
				send={send}
				stop={stop}
			/>
		</div>
	);
}

/** One timeline row: a time label, a bubble, a task pill or a file card. */
function ChatRow({
	item,
	onOpenTask,
}: {
	readonly item: ChatItem;
	readonly onOpenTask?: ((task: TaskId) => void) | undefined;
}) {
	const { t } = useMessages(messages);
	switch (item.kind) {
		case "time":
			return <div className={styles.chatTime}>{formatClock(item.at)}</div>;
		case "user":
			return (
				<div className={styles.rowUser}>
					<div className={styles.bubbleUser}>{item.text}</div>
				</div>
			);
		case "assistant":
			return <AssistantBubble quote={item.quote} text={item.text} />;
		case "report":
			return (
				<div className={styles.rowAssistant}>
					<div className={styles.bubbleAssistant} data-agent-team-report="">
						<div className={styles.reportTitle}>
							{item.title}
							<span className={styles.reportLabel} data-agent-team-report-status={item.label}>
								{item.label}
							</span>
						</div>
						<Markdown breaks text={item.text} />
					</div>
				</div>
			);
		case "note":
			return (
				<div className={styles.rowAssistant}>
					<div className={styles.bubbleAssistant}>
						<div className={styles.noteSender}>{item.sender}</div>
						<Markdown breaks text={item.text} />
					</div>
				</div>
			);
		case "task":
			return (
				<button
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
			);
		case "file":
			return (
				<button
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
			);
	}
}

/** An assistant answer in a light-overlay bubble, Markdown drawn; a reply to a person's message quotes it first. */
function AssistantBubble({
	text,
	quote,
	writing,
}: {
	readonly text: string;
	readonly quote?: string | undefined;
	readonly writing?: boolean;
}) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.rowAssistant}>
			<div className={styles.bubbleAssistant}>
				{quote !== undefined && quote !== "" ? (
					<div className={styles.quote}>
						{t("replyPrefix")}
						{quote}
					</div>
				) : null}
				<Markdown breaks text={text} writing={writing ?? false} />
			</div>
		</div>
	);
}

/** The chat's composer: the rounded field with its "+" at the start and the green send button at the end. */
function ChatComposer({
	busy,
	send,
	stop,
	seed,
	placeholder,
}: {
	readonly busy: boolean;
	readonly send: FeedHeld["can"]["send"];
	readonly stop: FeedHeld["can"]["stop"];
	readonly seed?: ComposerSeed | null | undefined;
	readonly placeholder: string;
}) {
	const { t } = useMessages(messages);
	const [draft, setDraft] = useState("");
	const inputRef = useRef<HTMLTextAreaElement>(null);
	const action = useAction();
	// "Chat" buttons seed the draft and focus the field; a new nonce seeds again.
	useEffect(() => {
		if (seed === null || seed === undefined) return;
		setDraft(seed.text);
		inputRef.current?.focus();
	}, [seed]);
	const submit = async () => {
		const text = draft.trim();
		if (text === "" || send === undefined || action.pending) return;
		const result = await action.run((ctx) =>
			send.submit({ parts: [text], whenBusy: "steer", requestId: uuidv7() }, ctx),
		);
		if (result.kind === "done") {
			setDraft("");
			if (inputRef.current !== null) inputRef.current.style.height = "auto";
		}
	};
	const grow = (element: HTMLTextAreaElement) => {
		element.style.height = "auto";
		element.style.height = `${Math.min(element.scrollHeight, 180)}px`;
	};
	return (
		<div className={styles.composerDock}>
			<div className={styles.composer}>
				<button
					type="button"
					className={styles.composerPlus}
					aria-label={t("chatPlus")}
					title={t("chatPlus")}
					onClick={() => inputRef.current?.focus()}
				>
					<AddIcon />
				</button>
				<textarea
					ref={inputRef}
					className={styles.composerInput}
					data-agent-team-composer=""
					onChange={(event) => {
						setDraft(event.currentTarget.value);
						grow(event.currentTarget);
					}}
					onKeyDown={(event) => {
						if (event.key === "Enter" && !event.shiftKey) {
							event.preventDefault();
							void submit();
						}
					}}
					placeholder={placeholder}
					rows={1}
					value={draft}
				/>
				{busy && stop !== undefined ? (
					<button
						type="button"
						className={styles.composerStop}
						aria-label={t("stop")}
						data-agent-team-stop=""
						title={t("stop")}
						onClick={() => void action.run((ctx) => stop.abort(ctx))}
					>
						<StopCircleIcon />
					</button>
				) : null}
				<button
					type="button"
					className={styles.composerSend}
					aria-label={t("send")}
					data-agent-team-send=""
					disabled={draft.trim() === "" || send === undefined || action.pending}
					onClick={() => void submit()}
				>
					<ArrowUpwardIcon />
				</button>
			</div>
			<ErrorLine text={action.error} />
		</div>
	);
}
