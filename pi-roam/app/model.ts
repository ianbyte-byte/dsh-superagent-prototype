// The Agent Team app's shared page types: a member, a task and a member's capability configuration as the app holds
// them, and what the workbench shows.

import type { EpochMs, SessionId, ThingId } from "@earendil-works/pi-roam/v1";
import type { Artifact, KnowledgeItem, MemberId, TaskId, TaskStatus, ToolboxItem } from "../contract.ts";

/** A team member as the app shows it: its thing's id and state. */
export type MemberView = {
	readonly id: MemberId;
	readonly name: string;
	readonly role: string;
	readonly blurb: string;
	readonly session: SessionId;
	readonly assistant: boolean;
	readonly order: number;
};

/** A task as the app shows it: its thing's id and the state the workbench and overviews read. */
export type TaskView = {
	readonly id: TaskId;
	readonly title: string;
	readonly brief: string;
	readonly member: MemberId;
	readonly memberName: string;
	readonly memberSession: SessionId;
	readonly assistantSession: SessionId;
	readonly status: TaskStatus;
	readonly summary: string;
	readonly artifacts: readonly Artifact[];
	readonly createdAt: EpochMs;
	readonly updatedAt: EpochMs;
};

/** A member's capability configuration as the app shows it: its thing's id, the member and its items. */
export type ConfigView = {
	readonly id: ThingId;
	readonly member: MemberId;
	readonly toolbox: readonly ToolboxItem[];
	readonly knowledge: readonly KnowledgeItem[];
};

/** What the workbench shows: a task, a specialist's session, or nothing (the team assistant's workbench). */
export type Picked =
	| { readonly kind: "task"; readonly task: TaskId }
	| { readonly kind: "member"; readonly member: MemberId }
	| null;

/** The member workbench's four screens: details, capabilities, team norms and the computer. */
export type SubTab = "detail" | "ability" | "norms" | "computer";

/** A draft the chat composer takes from a "chat" button: its text and a number that changes per seed. */
export type ComposerSeed = { readonly text: string; readonly nonce: number };
