// The Agent Team plugin on the server: the team workspace kind (its fixed Session defaults and the roster its
// `made` hook sets up), the member kind (its `dispatch` and `send` methods act as the server through
// `SessionControl`), the task kind (its `report` method notifies the team assistant) and the teams Selection.

import {
	type Caller,
	type Ctx,
	defineFacet,
	epochNow,
	forbidden,
	invalid,
	isChordError,
	type PiRoamPrincipal,
	type Reference,
	type SessionId,
	type Source,
	sessionOf,
	type ThingListRow,
	ThingsList,
	uuidv7,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { InstructionsKind } from "@earendil-works/pi-roam/v1/prompt";
import {
	callerOf,
	makeThing,
	makeWorkspace,
	OneThing,
	type Requirement,
	ServerRuntime,
	serveSelections,
	Things,
	thingServer,
	workspaceServer,
} from "@earendil-works/pi-roam/v1/server";
import {
	checkMachine,
	machineAnswer,
	machineTick,
	placedLocation,
} from "@earendil-works/pi-roam/v1/server/environments";
import { modelOfferedCheck, nearestDefaults } from "@earendil-works/pi-roam/v1/server/sessions";
import {
	SessionControl,
	type SessionDefaults,
	SessionDefaultsKind,
	SessionWorkspace,
} from "@earendil-works/pi-roam/v1/sessions";
import {
	AgentTeamApp,
	type Artifact,
	type DispatchResult,
	type KnowledgeId,
	type KnowledgeItem,
	MemberConfigKind,
	MemberConfigState,
	type MemberId,
	MemberKind,
	MemberState,
	type MemberState as MemberStateValue_,
	OfficeKind,
	type ReportResult,
	type SendResult,
	TaskKind,
	TaskState,
	type TaskState as TaskStateValue_,
	Team,
	TeamsSelection,
	type ToolboxItem,
	type ToolId,
} from "./contract.ts";
import { agentTeamPlugin } from "./plugin.ts";
import {
	DEFAULT_NORMS,
	dispatchMessage,
	type MemberSpec,
	methodInstructions,
	ROSTER,
	reportMessage,
	rolePersona,
} from "./roster.ts";

/** A member's value until its `making` writes its own: never read before a make. */
const EMPTY_MEMBER = {
	role: "",
	blurb: "",
	team: "" as unknown as WorkspaceId,
	session: "" as unknown as SessionId,
	assistant: false,
	order: 0,
} as unknown as MemberStateValue_;

/** A task's value until its `making` writes its own: never read before a make. */
const EMPTY_TASK = {
	title: "",
	brief: "",
	team: "" as unknown as WorkspaceId,
	member: "" as unknown as MemberId,
	memberName: "",
	memberSession: "" as unknown as SessionId,
	assistantSession: "" as unknown as SessionId,
	status: "queued",
	summary: "",
	artifacts: [],
	createdAt: epochNow(),
	updatedAt: epochNow(),
	seq: 0,
} as unknown as TaskStateValue_;

/** Each member's state: written by its `making` from the make's input, retired with the member. */
const MemberStateValue = agentTeamPlugin.thingValue(MemberKind, "member-state", {
	version: 1,
	schema: MemberState,
	empty: EMPTY_MEMBER,
});

/** Each task's state: written by its `making` from the make's input, retired with the task. */
const TaskStateValue = agentTeamPlugin.thingValue(TaskKind, "task-state", {
	version: 1,
	schema: TaskState,
	empty: EMPTY_TASK,
});

/** A member config's value until its `making` writes its own: never read before a make. */
const EMPTY_CONFIG = {
	member: "" as unknown as MemberId,
	session: "" as unknown as SessionId,
	toolbox: [],
	knowledge: [],
} as unknown as MemberConfigState;

/** Each member config's state: written by its `making` from the make's input, retired with the config. */
const MemberConfigValue = agentTeamPlugin.thingValue(MemberConfigKind, "config-state", {
	version: 1,
	schema: MemberConfigState,
	empty: EMPTY_CONFIG,
});

/** Serves the team, member and task kinds on `host`. */
export default defineFacet((host) => {
	serveSelections(host, [TeamsSelection]);

	workspaceServer(host, Team, {
		making: async ({ parent, input, by }, ctx) => {
			const above = await nearestDefaults(parent, ctx);
			const machine = input.machine ?? (await thisDevice(ctx));
			const caller = callerOf(by);
			// Server code may name any machine; anyone else must pass the machine rule there, now and at the commit.
			if (caller.kind !== "server")
				checkMachine(machine, caller, await machineAnswer(await ctx.get(Things, {}), parent, machine, caller, ctx));
			const tick = machineTick(caller);
			const model = input.model !== undefined ? input.model : above.model;
			const requires: Requirement[] = [
				...(tick === undefined
					? []
					: [{ kind: "answer", workspace: parent, thing: machine, caller, tick } satisfies Requirement]),
				...(model === null ? [] : [modelOfferedCheck(parent, model)]),
			];
			const defaults: SessionDefaults = {
				model,
				// Placed in the parent: the fixed Defaults, made in this commit, can't reach the machine from the team.
				location: {
					kind: "folder",
					location: await placedLocation(parent, { machine, folder: input.folder }, ctx),
				},
				shared: above.shared,
				opensWith: above.opensWith,
			};
			return {
				private: input.private ?? false,
				opensWith: { kind: "app", app: AgentTeamApp },
				requires,
				things: [
					{ kind: SessionDefaultsKind, name: "Session defaults", input: { defaults }, fixed: true },
					{ kind: InstructionsKind, name: "团队工作规范", input: { text: DEFAULT_NORMS }, fixed: true },
					{ kind: OfficeKind, name: "团队办公室", input: {}, fixed: true },
				],
			};
		},
		// After the team's commit: the roster's sessions, role instructions and member things. Safe to repeat: a member
		// already in the team is left as it is.
		made: async ({ workspace, by }, ctx) => {
			await setupTeam(workspace, by, ctx);
		},
	});

	thingServer(host, MemberKind, {
		values: [MemberStateValue],
		implement: ({ thing, caller, self }) => {
			const state = MemberStateValue.at(self, thing);
			const runtime = self.registry(ServerRuntime);
			return {
				role: () => self.derive([state.value], ([s]) => s.role),
				blurb: () => self.derive([state.value], ([s]) => s.blurb),
				team: () => self.derive([state.value], ([s]) => s.team),
				session: () => self.derive([state.value], ([s]) => s.session),
				assistant: () => self.derive([state.value], ([s]) => s.assistant),
				order: () => self.derive([state.value], ([s]) => s.order),
				dispatch: (args, ctx) =>
					runtime.value.host.root(
						(root) => dispatchTask({ root, assistantId: thing, assistant: state.value.value, caller }, args),
						ctx,
					),
				send: (args, ctx) =>
					runtime.value.host.root(
						(root) => sendToMember({ root, assistantId: thing, assistant: state.value.value, caller }, args),
						ctx,
					),
			};
		},
		making: async ({ thing, input }, ctx) => {
			await MemberStateValue.start(thing, input, ctx);
		},
	});

	thingServer(host, TaskKind, {
		values: [TaskStateValue],
		implement: ({ thing, caller, self }) => {
			const state = TaskStateValue.at(self, thing);
			const runtime = self.registry(ServerRuntime);
			return {
				title: () => self.derive([state.value], ([s]) => s.title),
				brief: () => self.derive([state.value], ([s]) => s.brief),
				team: () => self.derive([state.value], ([s]) => s.team),
				member: () => self.derive([state.value], ([s]) => s.member),
				memberName: () => self.derive([state.value], ([s]) => s.memberName),
				memberSession: () => self.derive([state.value], ([s]) => s.memberSession),
				assistantSession: () => self.derive([state.value], ([s]) => s.assistantSession),
				status: () => self.derive([state.value], ([s]) => s.status),
				summary: () => self.derive([state.value], ([s]) => s.summary),
				artifacts: () => self.derive([state.value], ([s]) => s.artifacts),
				createdAt: () => self.derive([state.value], ([s]) => s.createdAt),
				updatedAt: () => self.derive([state.value], ([s]) => s.updatedAt),
				seq: () => self.derive([state.value], ([s]) => s.seq),
				markWorking: async (_args, ctx) => {
					const current = state.value.value;
					assertAssignee(caller, current, "mark the task as working");
					if (current.status !== "queued" && current.status !== "working")
						throw invalid("args", `agent-team: task ${thing} is ${current.status} and can't go back to working`);
					await state.update((s) => ({ ...s, status: "working", updatedAt: epochNow() }), ctx);
					return null;
				},
				report: (args, ctx) =>
					runtime.value.host.root(async (root) => {
						const current = state.value.value;
						assertAssignee(caller, current, "report on the task");
						// A final outcome stays until a person or the team assistant reopens the task; the same status may be re-reported.
						const terminal =
							current.status === "done" || current.status === "blocked" || current.status === "failed";
						if (terminal && args.status !== current.status)
							throw invalid(
								"args",
								`agent-team: task ${thing} is already ${current.status} and can't change to ${args.status}`,
							);
						let next = current;
						await state.update((s) => {
							next = {
								...s,
								status: args.status,
								summary: args.summary,
								artifacts: mergeArtifacts(s.artifacts, args.artifacts),
								seq: s.seq + 1,
								updatedAt: epochNow(),
							};
							return next;
						}, root);
						const final = next.status === "done" || next.status === "blocked" || next.status === "failed";
						if (final) {
							await (await root.get(SessionControl, { session: next.assistantSession })).send(
								{
									text: reportMessage(thing, next.title, next.status, next.summary, next.artifacts),
									author: { kind: "agent", session: next.memberSession, name: next.memberName },
									requestId: `dsh-agentteam:report:${thing}:${next.seq}`,
									whenBusy: "followUp",
								},
								root,
							);
						}
						return { status: next.status, notified: final } satisfies ReportResult;
					}, ctx),
			};
		},
		making: async ({ thing, input }, ctx) => {
			await TaskStateValue.start(thing, input, ctx);
		},
	});

	thingServer(host, MemberConfigKind, {
		values: [MemberConfigValue],
		implement: ({ thing, self }) => {
			const state = MemberConfigValue.at(self, thing);
			return {
				member: () => self.derive([state.value], ([s]) => s.member),
				session: () => self.derive([state.value], ([s]) => s.session),
				toolbox: () => self.derive([state.value], ([s]) => s.toolbox),
				knowledge: () => self.derive([state.value], ([s]) => s.knowledge),
				addTool: async (args, ctx) => {
					// Made here: the item's id is minted with uuidv7, like every id of the plugin's own.
					const made: ToolboxItem = {
						id: uuidv7() as ToolId,
						kind: args.kind,
						name: args.name,
						detail: args.detail ?? "",
					};
					await state.update((s) => ({ ...s, toolbox: [...s.toolbox, made] }), ctx);
					return made;
				},
				removeTool: async (args, ctx) => {
					await state.update((s) => ({ ...s, toolbox: s.toolbox.filter((item) => item.id !== args.id) }), ctx);
					return null;
				},
				addKnowledge: async (args, ctx) => {
					// Made here: the item's id is minted with uuidv7, like every id of the plugin's own.
					const made: KnowledgeItem = {
						id: uuidv7() as KnowledgeId,
						kind: args.kind,
						title: args.title,
						target: args.target,
					};
					await state.update((s) => ({ ...s, knowledge: [...s.knowledge, made] }), ctx);
					return made;
				},
				removeKnowledge: async (args, ctx) => {
					await state.update((s) => ({ ...s, knowledge: s.knowledge.filter((item) => item.id !== args.id) }), ctx);
					return null;
				},
			};
		},
		making: async ({ thing, input }, ctx) => {
			await MemberConfigValue.start(
				thing,
				{
					member: input.member,
					session: input.session,
					toolbox: input.toolbox ?? [],
					knowledge: input.knowledge ?? [],
				},
				ctx,
			);
		},
	});

	thingServer(host, OfficeKind, {
		implement: ({ workspace, caller, self }) => {
			const runtime = self.registry(ServerRuntime);
			return {
				addMember: (args, ctx) =>
					runtime.value.host.root(async (root) => {
						const things = await root.get(Things, {});
						const existing = await listThings(root, workspace, MemberKind.name);
						const name = args.name.trim();
						const role = args.role.trim();
						const duties = args.duties.trim();
						if (name === "" || role === "" || duties === "")
							throw invalid("args", "agent-team: a member's name, role and duties must not be blank");
						if (existing.some((row) => row.name === name))
							throw invalid("args", `agent-team: a member named "${name}" already exists`);
						// The new member goes after the last one in the sidebar.
						let order = 0;
						for (const row of existing) {
							const ref = await root.get(MemberKind.contract, { workspace, thing: row.thing });
							try {
								order = Math.max(order, ref.order!.value);
							} finally {
								ref.release();
							}
						}
						const spec: MemberSpec = {
							name,
							role,
							blurb: args.blurb.trim() === "" ? role : args.blurb.trim(),
							assistant: false,
							order: order + 1,
							duties,
						};
						const by: Source =
							caller.kind === "person"
								? { kind: "person", person: caller.person }
								: { kind: "plugin", plugin: agentTeamPlugin.name };
						const { workspace: sessionWs } = await makeWorkspace(
							things,
							SessionWorkspace,
							{ workspace, name: spec.name, input: {}, by },
							root,
						);
						const session = sessionOf(sessionWs);
						await makeThing(
							things,
							InstructionsKind,
							{ workspace: session, name: "角色设定", input: { text: rolePersona(spec) }, by },
							root,
						);
						await makeThing(
							things,
							InstructionsKind,
							{ workspace: session, name: "工作方法", input: { text: methodInstructions(spec) }, by },
							root,
						);
						const { thing: member } = await makeThing(
							things,
							MemberKind,
							{
								workspace,
								name: spec.name,
								input: {
									role: spec.role,
									blurb: spec.blurb,
									team: workspace,
									session,
									assistant: false,
									order: spec.order,
								},
								by,
							},
							root,
						);
						await makeThing(
							things,
							MemberConfigKind,
							{
								workspace,
								name: `${spec.name} · 能力配置`,
								input: { member, session, toolbox: [], knowledge: [] },
								by,
							},
							root,
						);
						return { member, session };
					}, ctx),
			};
		},
	});
});

/**
 * Sets the default roster up in a new team: for each member not there yet, its own session (under the team, its
 * Defaults giving the folder, machine and model), its role instructions in that session, and its member thing in the
 * team.
 */
async function setupTeam(team: WorkspaceId, by: Source, ctx: Ctx<PiRoamPrincipal>): Promise<void> {
	const things = await ctx.get(Things, {});
	const existing = new Set((await listThings(ctx, team, MemberKind.name)).map((row) => row.name));
	for (const spec of ROSTER) {
		if (existing.has(spec.name)) continue;
		const { workspace } = await makeWorkspace(
			things,
			SessionWorkspace,
			{ workspace: team, name: spec.name, input: {}, by },
			ctx,
		);
		const session = sessionOf(workspace);
		await makeThing(
			things,
			InstructionsKind,
			{ workspace: session, name: "角色设定", input: { text: rolePersona(spec) }, by },
			ctx,
		);
		await makeThing(
			things,
			InstructionsKind,
			{ workspace: session, name: "工作方法", input: { text: methodInstructions(spec) }, by },
			ctx,
		);
		const { thing: member } = await makeThing(
			things,
			MemberKind,
			{
				workspace: team,
				name: spec.name,
				input: {
					role: spec.role,
					blurb: spec.blurb,
					team,
					session,
					assistant: spec.assistant,
					order: spec.order,
				},
				by,
			},
			ctx,
		);
		await makeThing(
			things,
			MemberConfigKind,
			{
				workspace: team,
				name: `${spec.name} · 能力配置`,
				input: { member, session, toolbox: [], knowledge: [] },
				by,
			},
			ctx,
		);
	}
}

/** Every thing of `kind` at `workspace` (one look at its things list, then let go). */
async function listThings(
	ctx: Ctx<PiRoamPrincipal>,
	workspace: WorkspaceId,
	kind: string,
): Promise<readonly ThingListRow[]> {
	const list = await ctx.get(ThingsList, { workspace, kind: kind as never, from: "" });
	try {
		const watched = await list.list.watch(ctx);
		await watched.stop();
		return watched.value.rows;
	} finally {
		list.release();
	}
}

/** A member's state and its thing's name, read as the server; `undefined` when it is not reachable in `team`. */
type MemberInfo = MemberStateValue_ & { readonly name: string };

async function readMember(
	root: Ctx<PiRoamPrincipal>,
	team: WorkspaceId,
	member: MemberId,
): Promise<MemberInfo | undefined> {
	let ref: Reference<typeof MemberKind.contract>;
	try {
		ref = await root.get(MemberKind.contract, { workspace: team, thing: member });
	} catch (error) {
		if (isChordError(error, "forbidden")) return undefined;
		throw error;
	}
	try {
		return {
			// The server holds every tick: the state members are there; `name` is the thing object's own.
			name: ref.name.value,
			role: ref.role!.value,
			blurb: ref.blurb!.value,
			team: ref.team!.value,
			session: ref.session!.value,
			assistant: ref.assistant!.value,
			order: ref.order!.value,
		};
	} finally {
		ref.release();
	}
}

/** Whether `caller` is the team assistant's own session (or the server): only it dispatches and sends. */
function assertAssistant(caller: Caller, assistant: MemberStateValue_): void {
	if (!assistant.assistant)
		throw forbidden("agent-team: only the team assistant's member thing dispatches tasks and sends follow-ups");
	if (caller.kind === "server") return;
	if (caller.kind !== "agent" || caller.session !== assistant.session)
		throw forbidden("agent-team: only the team assistant's own session may dispatch tasks and send follow-ups");
}

/** Whether `caller` is the task's assignee session (or the server): only it reports on the task. */
function assertAssignee(caller: Caller, task: TaskStateValue_, what: string): void {
	if (caller.kind === "server") return;
	if (caller.kind !== "agent" || caller.session !== task.memberSession)
		throw forbidden(`agent-team: only the task's assignee may ${what}`);
}

/** Makes a task for the target member and puts it in front of that member's agent. */
async function dispatchTask(
	{
		root,
		assistantId,
		assistant,
		caller,
	}: {
		readonly root: Ctx<PiRoamPrincipal>;
		readonly assistantId: MemberId;
		readonly assistant: MemberStateValue_;
		readonly caller: Caller;
	},
	args: { readonly member: MemberId; readonly title: string; readonly brief: string; readonly call: string },
): Promise<DispatchResult> {
	assertAssistant(caller, assistant);
	const target = await readMember(root, assistant.team, args.member);
	if (target === undefined) throw invalid("args", `agent-team: member ${args.member} is not in this team`);
	if (target.assistant) throw invalid("args", "agent-team: the team assistant cannot dispatch a task to itself");
	const things = await root.get(Things, {});
	const assistantName = (await things.nameOf({ thing: assistantId }, root)) ?? "";
	const now = epochNow();
	const { thing: task } = await makeThing(
		things,
		TaskKind,
		{
			workspace: assistant.team,
			name: args.title,
			input: {
				title: args.title,
				brief: args.brief,
				team: assistant.team,
				member: args.member,
				memberName: target.name,
				memberSession: target.session,
				assistantSession: assistant.session,
				status: "queued",
				summary: "",
				artifacts: [] satisfies Artifact[],
				createdAt: now,
				updatedAt: now,
				seq: 0,
			},
			by: { kind: "plugin", plugin: agentTeamPlugin.name },
		},
		root,
	);
	// The member's worker starts if it is down; the message carries the task id and how to report.
	await (await root.get(SessionControl, { session: target.session })).send(
		{
			text: dispatchMessage(task, args.title, args.brief),
			author: { kind: "agent", session: assistant.session, name: assistantName },
			requestId: `dsh-agentteam:dispatch:${args.call}`,
			whenBusy: "followUp",
		},
		root,
	);
	const taskRef = await root.get(TaskKind.contract, { workspace: assistant.team, thing: task });
	try {
		// The server holds every tick: the method is there.
		await taskRef.markWorking!({}, root);
	} finally {
		taskRef.release();
	}
	return { task, member: args.member, memberName: target.name, session: target.session };
}

/** Sends a follow-up message to the target member's agent. */
async function sendToMember(
	{
		root,
		assistantId,
		assistant,
		caller,
	}: {
		readonly root: Ctx<PiRoamPrincipal>;
		readonly assistantId: MemberId;
		readonly assistant: MemberStateValue_;
		readonly caller: Caller;
	},
	args: { readonly member: MemberId; readonly text: string; readonly call: string },
): Promise<SendResult> {
	assertAssistant(caller, assistant);
	const target = await readMember(root, assistant.team, args.member);
	if (target === undefined) throw invalid("args", `agent-team: member ${args.member} is not in this team`);
	if (target.session === assistant.session)
		throw invalid("args", "agent-team: the team assistant cannot send a follow-up to itself");
	const things = await root.get(Things, {});
	const assistantName = (await things.nameOf({ thing: assistantId }, root)) ?? "";
	await (await root.get(SessionControl, { session: target.session })).send(
		{
			text: args.text,
			author: { kind: "agent", session: assistant.session, name: assistantName },
			requestId: `dsh-agentteam:send:${args.call}`,
			whenBusy: "followUp",
		},
		root,
	);
	return { member: args.member, memberName: target.name, session: target.session };
}

/** This device's machine (Pi's `pi.environments.this-device`), refused when there is none to start a team on. */
async function thisDevice(ctx: Ctx<PiRoamPrincipal>): Promise<MachineId> {
	const device = (await ctx.get(OneThing, { kind: ThisDevice.name })).thing.value;
	if (device === "") throw forbidden("agent-team: no machine for the team");
	return device as MachineId;
}

/** Merges a report's artifacts into the task's: a known path takes the latest action in its place, new paths append. */
function mergeArtifacts(previous: readonly Artifact[], next: readonly Artifact[] | undefined): Artifact[] {
	if (next === undefined) return [...previous];
	const merged = new Map(previous.map((artifact) => [artifact.path, artifact]));
	for (const artifact of next) merged.set(artifact.path, artifact);
	return [...merged.values()];
}
