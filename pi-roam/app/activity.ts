// Figures the Agent Team app derives from a conversation's view and from task states: the workbench's activity
// line, a task's status words and the artifact action words. Pure functions, tested without a page.

import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import type { ArtifactAction, TaskStatus } from "../contract.ts";

/** What a conversation's tool calls did so far: files written, edited, read and commands run. */
export type ActivityCounts = {
	readonly written: number;
	readonly edited: number;
	readonly read: number;
	readonly commands: number;
};

/** Counts the coding tools' calls in a conversation's view: write, edit, read and bash calls of its assistant messages. */
export function countActivity(view: ConversationView | null): ActivityCounts {
	let written = 0;
	let edited = 0;
	let read = 0;
	let commands = 0;
	for (const entry of view?.entries ?? []) {
		for (const message of entry.model ?? []) {
			if (message.role !== "assistant") continue;
			for (const part of message.content) {
				if (part.type !== "toolCall") continue;
				if (part.name === "write") written++;
				else if (part.name === "edit") edited++;
				else if (part.name === "read") read++;
				else if (part.name === "bash") commands++;
			}
		}
	}
	return { written, edited, read, commands };
}

/** The message key of a task's status word. */
export function statusKey(
	status: TaskStatus,
): "statusQueued" | "statusWorking" | "statusDone" | "statusBlocked" | "statusFailed" {
	switch (status) {
		case "queued":
			return "statusQueued";
		case "working":
			return "statusWorking";
		case "done":
			return "statusDone";
		case "blocked":
			return "statusBlocked";
		case "failed":
			return "statusFailed";
	}
}

/** The message key of an artifact's action word. */
export function artifactKey(
	action: ArtifactAction,
): "artifactActionCreated" | "artifactActionEdited" | "artifactActionDeleted" {
	switch (action) {
		case "created":
			return "artifactActionCreated";
		case "edited":
			return "artifactActionEdited";
		case "deleted":
			return "artifactActionDeleted";
	}
}

/** A time of day as HH:MM in the reader's clock. */
export function formatClock(ms: number): string {
	const date = new Date(ms);
	return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
