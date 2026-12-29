// The Agent Team plugin's contract: the team workspace kind (`dsh.agentteam.team`), the member kind
// (`dsh.agentteam.member`) and the task kind (`dsh.agentteam.task`), the Agent Team app and the teams Selection.
// Data only: every facet imports it.

import {
	arr,
	type Brand,
	bool,
	EpochMs,
	editor,
	type IdOf,
	int,
	method,
	nul,
	obj,
	oneOf,
	opt,
	participant,
	SessionId,
	type Static,
	str,
	type ThingId,
	TypedPath,
	viewer,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { ModelChoiceOrNull } from "@earendil-works/pi-roam/v1/sessions";
import { messages } from "./messages.ts";
import { agentTeamPlugin } from "./plugin.ts";

/** The Agent Team app (`dsh.agentteam.app`): the team workspace opens with it, and Home's tile opens it. */
export const AgentTeamApp = agentTeamPlugin.app("app");

/** A team's make input: its working folder, machine (This device when left out), the model its sessions start with and whether it is Private. */
export const TeamInput = obj({
	folder: TypedPath,
	machine: opt(str<MachineId>({ min: 1, max: 200 })),
	model: opt(ModelChoiceOrNull),
	private: opt(bool()),
});

/** A team's make input (see `TeamInput`). */
export type TeamInput = Static<typeof TeamInput>;

/**
 * A team: a place holding its team assistant's and specialists' sessions, their member things and the tasks the
 * assistant dispatched. Its `making` adds one fixed Session defaults thing (its folder, machine and model), so every
 * session made in it starts there; its `made` hook sets the default roster up. It opens with the Agent Team app.
 */
export const Team = agentTeamPlugin.workspace("team", {
	leaf: false,
	make: { atLeast: editor },
	input: TeamInput,
});

/** A member's id: a thing id branded with the member kind's name (as `IdOf<typeof MemberKind>`). */
export type MemberId = ThingId & Brand<string, "dsh.agentteam.member">;
export const MemberId = str<MemberId>();

/** A task's id: a thing id branded with the task kind's name (as `IdOf<typeof TaskKind>`). */
export type TaskId = ThingId & Brand<string, "dsh.agentteam.task">;
export const TaskId = str<TaskId>();

/** A task's stage: queued (not delivered yet), working, done, blocked or failed. */
export const TaskStatus = oneOf("queued", "working", "done", "blocked", "failed");
export type TaskStatus = Static<typeof TaskStatus>;

/** The status a member's report sets: progress (working) or a final outcome (done, blocked, failed). */
export const ReportStatus = oneOf("working", "done", "blocked", "failed");
export type ReportStatus = Static<typeof ReportStatus>;

/** What an artifact is: a file created, edited or deleted for a task. */
export const ArtifactAction = oneOf("created", "edited", "deleted");
export type ArtifactAction = Static<typeof ArtifactAction>;

/** One artifact of a task: a file path as the member gave it and what happened to it. */
export const Artifact = obj({ path: str({ min: 1, max: 1000 }), action: ArtifactAction });
export type Artifact = Static<typeof Artifact>;

/** What a dispatch answers: the new task, its assignee and that member's session. */
export const DispatchResult = obj({ task: TaskId, member: MemberId, memberName: str(), session: SessionId });
export type DispatchResult = Static<typeof DispatchResult>;

/** What a follow-up send answers: the member it reached and that member's session. */
export const SendResult = obj({ member: MemberId, memberName: str(), session: SessionId });
export type SendResult = Static<typeof SendResult>;

/** What a report answers: the task's status now, and whether the team assistant was notified. */
export const ReportResult = obj({ status: TaskStatus, notified: bool() });
export type ReportResult = Static<typeof ReportResult>;

// No `name`: a thing object's `name` is the things layer's own (its row's name), not a state member.
const MEMBER_FIELDS = {
	role: str({ max: 200 }),
	blurb: str({ max: 600 }),
	team: WorkspaceId,
	session: SessionId,
	assistant: bool(),
	order: int({ min: 0 }),
};

/** A member's stored state: who it is, its team and its own session. */
export const MemberState = obj(MEMBER_FIELDS);
export type MemberState = Static<typeof MemberState>;

/**
 * A team member (`dsh.agentteam.member`): made by the plugin's server code for a team (no `make`). Read shows who it
 * is; Dispatch (the agents', Participant) lets the team assistant dispatch tasks and send follow-ups through it. The
 * server decides each call from the caller's session.
 */
export const MemberKind = agentTeamPlugin.thing("member", {
	version: 1,
	state: MEMBER_FIELDS,
	methods: {
		/** Makes a task for `member` in this member's team and puts it in front of that member's agent. */
		dispatch: method(
			obj({
				member: MemberId,
				title: str({ min: 1, max: 200 }),
				brief: str({ min: 1, max: 20_000 }),
				call: str({ min: 1, max: 150 }),
			}),
			DispatchResult,
		),
		/** Sends a follow-up message to `member`'s agent, without making a task. */
		send: method(
			obj({ member: MemberId, text: str({ min: 1, max: 20_000 }), call: str({ min: 1, max: 150 }) }),
			SendResult,
		),
	},
	ticks: {
		read: {
			label: messages.message("tickMemberRead"),
			gives: ["role", "blurb", "team", "session", "assistant", "order"],
			atLeast: viewer,
		},
		// Named apart from the methods it gives (a name is one member or one tick).
		coordinate: {
			label: messages.message("tickDispatch"),
			for: "agents",
			gives: ["read", "dispatch", "send"],
			atLeast: participant,
		},
	},
	input: MemberState,
});

const TASK_FIELDS = {
	title: str({ max: 200 }),
	brief: str({ max: 20_000 }),
	team: WorkspaceId,
	member: MemberId,
	memberName: str({ max: 200 }),
	memberSession: SessionId,
	assistantSession: SessionId,
	status: TaskStatus,
	summary: str({ max: 20_000 }),
	artifacts: arr(Artifact, { max: 100 }),
	createdAt: EpochMs,
	updatedAt: EpochMs,
	seq: int({ min: 0 }),
};

/** A task's stored state: the dispatched brief, its assignee, status, result and artifacts. */
export const TaskState = obj(TASK_FIELDS);
export type TaskState = Static<typeof TaskState>;

/**
 * A team task (`dsh.agentteam.task`): made by the plugin's server code when the team assistant dispatches work (no
 * `make`). Read shows it; Report (the agents', Participant) lets its assignee record progress or a result, and the
 * server notifies the team assistant on a final outcome.
 */
export const TaskKind = agentTeamPlugin.thing("task", {
	version: 1,
	state: TASK_FIELDS,
	methods: {
		/** Marks the task as delivered to its member (server only). */
		markWorking: method(obj({})),
		/** Records the assignee's progress or result; a final outcome notifies the team assistant. */
		report: method(
			obj({
				status: ReportStatus,
				summary: str({ min: 1, max: 20_000 }),
				artifacts: opt(arr(Artifact, { max: 100 })),
			}),
			ReportResult,
		),
	},
	ticks: {
		read: {
			label: messages.message("tickTaskRead"),
			gives: [
				"title",
				"brief",
				"team",
				"member",
				"memberName",
				"memberSession",
				"assistantSession",
				"status",
				"summary",
				"artifacts",
				"createdAt",
				"updatedAt",
				"seq",
			],
			atLeast: viewer,
		},
		// Named apart from the method it gives (a name is one member or one tick).
		outcome: {
			label: messages.message("tickReport"),
			for: "agents",
			gives: ["read", "report", "markWorking"],
			atLeast: participant,
		},
	},
	input: TaskState,
});

/** A toolbox item's id. */
export type ToolId = Brand<string, "dsh.agentteam.tool">;
export const ToolId = str<ToolId>();

/** A knowledge item's id. */
export type KnowledgeId = Brand<string, "dsh.agentteam.knowledge">;
export const KnowledgeId = str<KnowledgeId>();

/** What a toolbox item is: a plugin, a skill or an MCP server. */
export const ToolKind = oneOf("plugin", "skill", "mcp");
export type ToolKind = Static<typeof ToolKind>;

/** One item of a member's toolbox: what the team equipped it with (injected into its prompt). */
export const ToolboxItem = obj({
	id: ToolId,
	kind: ToolKind,
	name: str({ min: 1, max: 200 }),
	detail: str({ max: 1000 }),
});
export type ToolboxItem = Static<typeof ToolboxItem>;

/** What a knowledge item is: a file or a link. */
export const KnowledgeKind = oneOf("file", "link");
export type KnowledgeKind = Static<typeof KnowledgeKind>;

/** One item of a member's knowledge base: a file or link the member can consult (injected into its prompt). */
export const KnowledgeItem = obj({
	id: KnowledgeId,
	kind: KnowledgeKind,
	title: str({ min: 1, max: 200 }),
	target: str({ min: 1, max: 1000 }),
});
export type KnowledgeItem = Static<typeof KnowledgeItem>;

const CONFIG_FIELDS = {
	member: MemberId,
	session: SessionId,
	toolbox: arr(ToolboxItem, { max: 50 }),
	knowledge: arr(KnowledgeItem, { max: 50 }),
};

/** A member's capability configuration: the member it configures, its toolbox and its knowledge base. */
export const MemberConfigState = obj(CONFIG_FIELDS);
export type MemberConfigState = Static<typeof MemberConfigState>;

/** A member config's id. */
export type MemberConfigId = IdOf<typeof MemberConfigKind>;
export const MemberConfigId = str<MemberConfigId>();

/**
 * A member's capability configuration (`dsh.agentteam.member-config`): one thing per member in its team workspace,
 * holding the toolbox and knowledge base the workbench's capability tab edits. Its items are rendered into that
 * member's session prompt (the worker facet's prompt section), so adding one really equips the member.
 */
export const MemberConfigKind = agentTeamPlugin.thing("member-config", {
	version: 1,
	make: { atLeast: editor },
	state: CONFIG_FIELDS,
	methods: {
		/** Adds a toolbox item; answers the item made. */
		addTool: method(
			obj({ kind: ToolKind, name: str({ min: 1, max: 200 }), detail: opt(str({ max: 1000 })) }),
			ToolboxItem,
		),
		/** Removes a toolbox item. */
		removeTool: method(obj({ id: ToolId }), nul()),
		/** Adds a knowledge item; answers the item made. */
		addKnowledge: method(
			obj({ kind: KnowledgeKind, title: str({ min: 1, max: 200 }), target: str({ min: 1, max: 1000 }) }),
			KnowledgeItem,
		),
		/** Removes a knowledge item. */
		removeKnowledge: method(obj({ id: KnowledgeId }), nul()),
	},
	ticks: {
		read: {
			label: messages.message("tickConfigRead"),
			gives: ["member", "session", "toolbox", "knowledge"],
			atLeast: viewer,
		},
		edit: {
			label: messages.message("tickConfigEdit"),
			gives: ["read", "addTool", "removeTool", "addKnowledge", "removeKnowledge"],
			atLeast: editor,
		},
	},
	input: obj({
		member: MemberId,
		session: SessionId,
		toolbox: opt(arr(ToolboxItem, { max: 50 })),
		knowledge: opt(arr(KnowledgeItem, { max: 50 })),
	}),
});

/** What adding a team member takes: its name, role, blurb and duties. */
export const AddMember = obj({
	name: str({ min: 1, max: 200 }),
	role: str({ min: 1, max: 200 }),
	blurb: str({ min: 1, max: 600 }),
	duties: str({ min: 1, max: 2000 }),
});
export type AddMember = Static<typeof AddMember>;

/** What adding a team member answers: its member thing and its own session. */
export const AddedMember = obj({ member: MemberId, session: SessionId });
export type AddedMember = Static<typeof AddedMember>;

/** A team office's id. */
export type OfficeId = IdOf<typeof OfficeKind>;
export const OfficeId = str<OfficeId>();

/**
 * A team's office (`dsh.agentteam.office`): one per team workspace. Its `addMember` method (people at Editor) sets a
 * new member up as the server: its own session, its role setting and working method, its member thing and its
 * capability configuration.
 */
export const OfficeKind = agentTeamPlugin.thing("office", {
	version: 1,
	make: { atLeast: editor },
	methods: {
		/** Adds a member to this office's team; answers its member thing and its session. */
		addMember: method(AddMember, AddedMember),
	},
	ticks: {
		edit: {
			label: messages.message("tickOfficeEdit"),
			gives: ["addMember"],
			atLeast: editor,
		},
	},
	input: obj({}),
});

/** Every team the reader may open, newest activity first: the Agent Team app's home list. */
export const TeamsSelection = agentTeamPlugin.selection("teams", {
	kinds: [Team],
	depth: "everything",
	sort: [{ by: "touchedAt", dir: "desc" }],
});
