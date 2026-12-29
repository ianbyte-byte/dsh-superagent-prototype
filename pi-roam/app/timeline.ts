// The chat's timeline, pure: a conversation's committed entries (assistant answers, person inputs, member reports and
// agent notes), the team's task pills and their artifact file cards, in time order with time labels. Kept apart from
// the chat component so the parsing can be tested without a page.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { inputAuthor, saidParts } from "@earendil-works/pi-roam/v1/harness";
import type { ConversationView, EntryRecord } from "@earendil-works/pi-roam/v1/web";
import type { Artifact } from "../contract.ts";
import type { TaskView } from "./model.ts";

/** One row of the chat's timeline. */
export type ChatItem =
	| { readonly kind: "time"; readonly key: string; readonly at: number }
	| { readonly kind: "user"; readonly key: string; readonly at: number; readonly text: string }
	| {
			readonly kind: "assistant";
			readonly key: string;
			readonly at: number;
			readonly text: string;
			/** The user message this answer replies to, shown as "回复：…" at the top of its bubble. */
			readonly quote?: string;
	  }
	| {
			readonly kind: "report";
			readonly key: string;
			readonly at: number;
			readonly title: string;
			readonly label: string;
			readonly text: string;
	  }
	| {
			readonly kind: "note";
			readonly key: string;
			readonly at: number;
			readonly sender: string;
			readonly text: string;
	  }
	| { readonly kind: "task"; readonly key: string; readonly at: number; readonly task: TaskView }
	| {
			readonly kind: "file";
			readonly key: string;
			readonly at: number;
			readonly task: TaskView;
			readonly artifact: Artifact;
	  };

type Part = { readonly type?: string; readonly text?: string };

/** The text of a message's content: a string, or its text parts joined by blank lines. */
export function messageText(content: unknown): string {
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return (content as readonly Part[])
		.filter((part) => part?.type === "text" && typeof part.text === "string")
		.map((part) => part.text ?? "")
		.join("\n\n");
}

/** An assistant entry's text: its text parts, no thinking and no tool calls. */
function assistantText(entry: EntryRecord): string {
	const message = entry.model?.[0];
	if (message === undefined || message.role !== "assistant") return "";
	return messageText(message.content).trim();
}

/** A user entry's said text: the content without its sender block and mention expansions. */
function saidText(entry: EntryRecord): string {
	const content = entry.model?.[0]?.content;
	if (typeof content === "string") return content.trim();
	if (!Array.isArray(content)) return "";
	const parts = saidParts(content as readonly Part[], entry);
	return parts
		.filter((part) => part.type === "text" && typeof part.text === "string")
		.map((part) => part.text ?? "")
		.join("\n\n")
		.trim();
}

/** An entry's time: its model message's timestamp, 0 without one. */
function entryAt(entry: EntryRecord): number {
	const timestamp = (entry.model?.[0] as { readonly timestamp?: number } | undefined)?.timestamp;
	return typeof timestamp === "number" ? timestamp : 0;
}

/** The report message's format: `任务 <id>「<title>」<label>：\n<body>`. */
const REPORT = /^任务 \S+「([^」]*)」([^\n：]+)：\n?([\s\S]*)$/;

/** A member's report message split into the task's title, its outcome word and its body; `undefined` when it is none. */
export function parseReport(
	text: string,
): { readonly title: string; readonly label: string; readonly text: string } | undefined {
	const match = REPORT.exec(text);
	if (match === null) return undefined;
	return { title: match[1] ?? "", label: match[2] ?? "", text: (match[3] ?? "").trim() };
}

/**
 * The chat's timeline from `view`'s entries and the team's `tasks`: entries, task pills and file cards in time order,
 * with time labels before user messages after a minute and across longer gaps. In the assistant's chat, a member's
 * report message is drawn as its task's titled report; in a member's chat, the team assistant's messages are notes.
 */
export function buildTimeline({
	view,
	tasks,
	mode,
	session,
}: {
	readonly view: ConversationView | null;
	readonly tasks: readonly TaskView[] | undefined;
	readonly mode: "assistant" | "member";
	readonly session: SessionId;
}): readonly ChatItem[] {
	const items: { readonly item: ChatItem; readonly rank: number }[] = [];
	// The last person message not answered yet: the next assistant bubble quotes it as "回复：…".
	let pendingQuote: string | undefined;
	for (const entry of view?.entries ?? []) {
		const at = entryAt(entry);
		if (entry.kind === "pi.assistant") {
			const text = assistantText(entry);
			if (text !== "") {
				const quote = pendingQuote;
				pendingQuote = undefined;
				items.push({
					item: { kind: "assistant", key: `e:${entry.id}`, at, text, ...(quote === undefined ? {} : { quote }) },
					rank: 0,
				});
			}
			continue;
		}
		const message = entry.model?.[0];
		if (message === undefined || message.role !== "user") continue;
		const text = saidText(entry);
		if (text === "") continue;
		const author = inputAuthor(entry);
		if (author !== undefined && author.kind !== "person") {
			if (mode === "assistant" && author.kind === "agent") {
				const report = parseReport(text);
				if (report !== undefined) {
					items.push({ item: { kind: "report", key: `e:${entry.id}`, at, ...report }, rank: 0 });
					continue;
				}
			}
			items.push({ item: { kind: "note", key: `e:${entry.id}`, at, sender: author.name, text }, rank: 0 });
			continue;
		}
		pendingQuote = text.split("\n")[0]?.slice(0, 60) ?? text.slice(0, 60);
		items.push({ item: { kind: "user", key: `e:${entry.id}`, at, text }, rank: 0 });
	}
	if (mode === "assistant") {
		for (const task of tasks ?? []) {
			if (task.assistantSession !== session) continue;
			items.push({ item: { kind: "task", key: `t:${task.id}`, at: task.createdAt, task }, rank: 1 });
			task.artifacts.forEach((artifact, index) => {
				items.push({
					item: { kind: "file", key: `f:${task.id}:${index}`, at: task.updatedAt, task, artifact },
					rank: 2,
				});
			});
		}
	}
	items.sort((a, b) => a.item.at - b.item.at || a.rank - b.rank);
	const out: ChatItem[] = [];
	let lastShown = items[0]?.item.at ?? 0;
	items.forEach(({ item }, index) => {
		if (index > 0 && ((item.kind === "user" && item.at - lastShown > 60_000) || item.at - lastShown > 5 * 60_000)) {
			out.push({ kind: "time", key: `time:${item.key}`, at: item.at });
			lastShown = item.at;
		}
		out.push(item);
	});
	return out;
}
