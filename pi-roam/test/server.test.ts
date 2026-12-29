// The Agent Team plugin on a real server: a team made by a person sets up its roster (the assistant and five
// specialists, each with its own session and role instructions); the team assistant's dispatch makes a task and
// puts it in front of the member's agent; the member's report records the result and notifies the team assistant.
// A testServer with the real sessions plugin and the test model provider; the worker processes are real.

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type PiRoamPrincipal,
	type SessionId,
	type ThingListRow,
	ThingsList,
	until,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { InstructionsKind } from "@earendil-works/pi-roam/v1/prompt";
import { callerKey, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import {
	ids,
	owner as machineOwner,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testModelProvider,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView, EntryRecord } from "@earendil-works/pi-roam/v1/web";
import { type MemberId, MemberKind, type TaskId, TaskKind, Team } from "../contract.ts";
import { ROSTER } from "../roster.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let t: TestServer;
let owner: PagePerson;
let folder: string;
let pi: WorkspaceId;
let team: WorkspaceId;

/** Runs `fn` as trusted server code. */
function asServer<T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>): Promise<T> {
	return t.host.root(fn, context);
}

/** Every thing of `kind` at `workspace`, one look at the things list as the server. */
function listRows(ctx: Ctx<PiRoamPrincipal>, workspace: WorkspaceId, kind: string): Promise<readonly ThingListRow[]> {
	return (async () => {
		const list = await ctx.get(ThingsList, { workspace, kind: kind as never, from: "" });
		try {
			const watched = await list.list.watch(ctx);
			await watched.stop();
			return watched.value.rows;
		} finally {
			list.release();
		}
	})();
}

/** The text an entry carries, from its model messages and its data. */
function entryText(entry: EntryRecord): string {
	const parts: string[] = [];
	for (const message of entry.model ?? []) {
		if (typeof message.content === "string") {
			parts.push(message.content);
			continue;
		}
		for (const part of message.content) if (part.type === "text") parts.push(part.text);
	}
	if (entry.data !== undefined) parts.push(JSON.stringify(entry.data));
	return parts.join("\n");
}

/** Waits until `session`'s conversation has an entry whose text contains `needle`, as the server. */
async function waitForEntry(session: SessionId, needle: string): Promise<EntryRecord> {
	return asServer(async (ctx) => {
		const feed = await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN as ConversationKey });
		try {
			const view = (await until(
				feed.view!,
				(v) => v !== null && (v as ConversationView).entries.some((entry) => entryText(entry).includes(needle)),
				within(`an entry with ${needle}`, ctx),
			)) as ConversationView;
			const found = view.entries.find((entry) => entryText(entry).includes(needle));
			assert.ok(found !== undefined);
			return found;
		} finally {
			feed.release();
		}
	});
}

/** Reads a member's state and name as the server. */
async function memberOf(id: MemberId): Promise<{
	readonly name: string;
	readonly role: string;
	readonly assistant: boolean;
	readonly session: SessionId;
	readonly team: WorkspaceId;
}> {
	return asServer(async (ctx) => {
		const ref = await ctx.get(MemberKind.contract, { workspace: team, thing: id });
		try {
			return {
				name: ref.name.value,
				role: ref.role!.value,
				assistant: ref.assistant!.value,
				session: ref.session!.value,
				team: ref.team!.value,
			};
		} finally {
			ref.release();
		}
	});
}

/** Reads a task's state as the server. */
async function taskOf(id: TaskId): Promise<{
	readonly title: string;
	readonly status: string;
	readonly summary: string;
	readonly artifacts: readonly { readonly path: string; readonly action: string }[];
	readonly member: MemberId;
	readonly memberSession: SessionId;
	readonly assistantSession: SessionId;
	readonly seq: number;
}> {
	return asServer(async (ctx) => {
		const ref = await ctx.get(TaskKind.contract, { workspace: team, thing: id });
		try {
			return {
				title: ref.title!.value,
				status: ref.status!.value,
				summary: ref.summary!.value,
				artifacts: ref.artifacts!.value,
				member: ref.member!.value,
				memberSession: ref.memberSession!.value,
				assistantSession: ref.assistantSession!.value,
				seq: ref.seq!.value,
			};
		} finally {
			ref.release();
		}
	});
}

/** The member thing of `name` in the team. */
async function memberNamed(name: string): Promise<{ readonly id: MemberId; readonly session: SessionId }> {
	const rows = await asServer((ctx) => listRows(ctx, team, MemberKind.name));
	const row = rows.find((candidate) => candidate.name === name);
	assert.ok(row !== undefined, `member ${name} exists`);
	const info = await memberOf(row.thing as MemberId);
	return { id: row.thing as MemberId, session: info.session };
}

beforeEach(async () => {
	folder = await mkdtemp(join(tmpdir(), "dsh-agentteam-"));
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	owner = await machineOwner(t, context);
	pi = await asServer(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));
	const provider = await testModelProvider(t, { workspace: pi, by: owner, script: ["收到"] }, context);
	const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
	team = await asServer(async (ctx) => {
		const things = await ctx.get(Things, {});
		const { workspace } = await makeWorkspace(
			things,
			Team,
			{
				workspace: pi,
				name: "AgentTeam",
				input: { folder, model },
				by: { kind: "person", person: owner.person },
			},
			ctx,
		);
		return workspace;
	});
	// The team's made hook sets the roster up after the commit: wait for it before the case runs.
	await asServer(async (ctx) => {
		const list = await ctx.get(ThingsList, { workspace: team, kind: MemberKind.name, from: "" });
		try {
			await until(list.list, (value) => value.rows.length >= ROSTER.length, within("the roster", ctx));
		} finally {
			list.release();
		}
	});
});

afterEach(async () => {
	await t?.close(context);
	await rm(folder, { recursive: true, force: true });
});

describe("a new team", () => {
	it("sets up the default roster: each member its own session, role instructions and member thing in the team", async () => {
		const rows = await asServer(async (ctx) => {
			const list = await ctx.get(ThingsList, { workspace: team, kind: MemberKind.name, from: "" });
			try {
				const listed = await until(
					list.list,
					(value) => value.rows.length >= ROSTER.length,
					within("the roster", ctx),
				);
				return listed.rows;
			} finally {
				list.release();
			}
		});
		assert.deepEqual(rows.map((row) => row.name).sort(), ROSTER.map((spec) => spec.name).sort());
		const sessions = new Set<string>();
		for (const spec of ROSTER) {
			const row = rows.find((candidate) => candidate.name === spec.name);
			assert.ok(row !== undefined);
			const member = await memberOf(row.thing as MemberId);
			assert.equal(member.name, spec.name);
			assert.equal(member.role, spec.role);
			assert.equal(member.assistant, spec.assistant);
			assert.equal(member.team, team);
			sessions.add(member.session);
			// The session lives right below the team, under the name of its member.
			const session = await asServer(async (ctx) => {
				const ref = await ctx.get(Workspace, { workspace: member.session });
				try {
					return ref.info.value;
				} finally {
					ref.release();
				}
			});
			assert.equal(session.parent, team);
			assert.equal(session.name, spec.name);
			// Its role instructions live in its own session.
			const instructions = await asServer((ctx) => listRows(ctx, member.session, InstructionsKind.name));
			assert.equal(instructions.length, 1);
			const text = await asServer(async (ctx) => {
				const ref = await ctx.get(InstructionsKind.contract, {
					workspace: member.session,
					thing: instructions[0]!.thing,
				});
				try {
					return ref.text!.value;
				} finally {
					ref.release();
				}
			});
			assert.ok(text.includes(spec.name));
		}
		assert.equal(sessions.size, ROSTER.length, "each member has a session of its own");
	});
});

describe("dispatch and report", () => {
	it("dispatch makes a task and puts it in front of the member's agent; report records it and notifies the assistant", async () => {
		const assistant = await memberNamed("团队助理");
		const architect = await memberNamed("架构师");

		const dispatched = await asServer(async (ctx) => {
			const ref = await ctx.get(MemberKind.contract, { workspace: team, thing: assistant.id });
			try {
				return await ref.dispatch!(
					{ member: architect.id, title: "组件分析", brief: "梳理 plant-edm 的组件并排序。", call: "call-1" },
					ctx,
				);
			} finally {
				ref.release();
			}
		});
		assert.equal(dispatched.member, architect.id);
		assert.equal(dispatched.memberName, "架构师");
		assert.equal(dispatched.session, architect.session);

		const task = await taskOf(dispatched.task);
		assert.equal(task.title, "组件分析");
		assert.equal(task.status, "working");
		assert.equal(task.member, architect.id);
		assert.equal(task.memberSession, architect.session);
		assert.equal(task.assistantSession, assistant.session);

		// The member session's agents hold the team's things from above through their session: Read and Dispatch/Report.
		const architectAgent = callerKey({ kind: "worker", session: architect.session });
		const ticks = await asServer(async (ctx) => {
			const things = await ctx.get(Things, {});
			const onMember = await things.answerOf(
				{ workspace: architect.session, thing: architect.id, callerKey: architectAgent },
				ctx,
			);
			const onTask = await things.answerOf(
				{ workspace: architect.session, thing: dispatched.task, callerKey: architectAgent },
				ctx,
			);
			return { onMember: onMember?.ticks ?? [], onTask: onTask?.ticks ?? [] };
		});
		assert.ok(ticks.onMember.includes("read"), "reads its member thing");
		assert.ok(ticks.onMember.includes("coordinate"), "holds the member thing (Dispatch)");
		assert.ok(ticks.onTask.includes("read"), "reads the task");
		assert.ok(ticks.onTask.includes("outcome"), "holds the task (Report)");

		// The member's own session got the task: its id and the brief arrive in its main conversation.
		const delivered = await waitForEntry(architect.session, dispatched.task);
		assert.ok(entryText(delivered).includes("梳理 plant-edm 的组件并排序。"));

		// The member reports: the task records the result and the team assistant's session is told.
		const reported = await asServer(async (ctx) => {
			const ref = await ctx.get(TaskKind.contract, { workspace: team, thing: dispatched.task });
			try {
				return await ref.report!(
					{
						status: "done",
						summary: "完成组件梳理，给出 5 个组件与优先级排序。",
						artifacts: [{ path: "docs/plant-edm.md", action: "created" }],
					},
					ctx,
				);
			} finally {
				ref.release();
			}
		});
		assert.deepEqual(reported, { status: "done", notified: true });

		const after = await taskOf(dispatched.task);
		assert.equal(after.status, "done");
		assert.equal(after.summary, "完成组件梳理，给出 5 个组件与优先级排序。");
		assert.deepEqual(after.artifacts, [{ path: "docs/plant-edm.md", action: "created" }]);
		assert.equal(after.seq, 1);

		const notice = await waitForEntry(assistant.session, "完成组件梳理");
		assert.ok(entryText(notice).includes("docs/plant-edm.md"));
	});
});
