// The Agent Team app's shared page types: a member and a task as the app holds them, and what the workbench shows.

import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import type { Artifact, MemberId, TaskId, TaskStatus } from "../contract.ts";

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

/** What the workbench shows: a task, a specialist's session, or nothing (the latest task or the hint). */
export type Picked =
	| { readonly kind: "task"; readonly task: TaskId }
	| { readonly kind: "member"; readonly member: MemberId }
	| null;
