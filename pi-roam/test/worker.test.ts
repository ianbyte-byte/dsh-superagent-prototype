// The Agent Team tools on a session's worker: a specialist's session holding its member thing gets the report tool
// behind code mode; a script calling it records the task's progress and answers what the server returned. The worker
// runs in the test's process on the faux model (testHarness), linked to a real server.

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, epochNow, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	owner as machineOwner,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import {
	type KnowledgeId,
	MemberConfigKind,
	type MemberId,
	MemberKind,
	type TaskId,
	TaskKind,
	type ToolId,
} from "../contract.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let t: TestServer;
let h: TestHarness;
let owner: PagePerson;

/** Runs `fn` as trusted server code. */
function asServer<T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>): Promise<T> {
	return t.host.root(fn, context);
}

beforeEach(async () => {
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	owner = await machineOwner(t, context);
	h = await testHarness(t, { plugins: [ROOT] }, context);
});

afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
	}
});

describe("the report tool", () => {
	it("records a member's progress on a task from a code-mode script", async () => {
		const member = await asServer(async (ctx) => {
			const things = await ctx.get(Things, {});
			const { thing } = await makeThing(
				things,
				MemberKind,
				{
					workspace: h.workspace,
					name: "测试工程师",
					input: {
						role: "测试工程师",
						blurb: "按改造范围制定测试与回归策略。",
						team: h.workspace,
						session: h.session,
						assistant: false,
						order: 1,
					},
					by: { kind: "person", person: owner.person },
				},
				ctx,
			);
			return thing as MemberId;
		});
		// The session's agents hold the member thing from its own workspace: the part gives the report tool.
		await h.held(member, (held) => held.granted.has("read"), context);

		const task = await asServer(async (ctx) => {
			const things = await ctx.get(Things, {});
			const now = epochNow();
			const { thing } = await makeThing(
				things,
				TaskKind,
				{
					workspace: h.workspace,
					name: "登录回归",
					input: {
						title: "登录回归",
						brief: "验证登录流程的回归测试。",
						team: h.workspace,
						member,
						memberName: "测试工程师",
						memberSession: h.session,
						assistantSession: h.session,
						status: "working",
						summary: "",
						artifacts: [],
						createdAt: now,
						updatedAt: now,
						seq: 0,
					},
					by: { kind: "person", person: owner.person },
				},
				ctx,
			);
			return thing as TaskId;
		});

		h.respond([
			fauxAssistantMessage(
				[
					fauxToolCall("codemode", {
						code:
							`const r = await tools.dsh__agentteam__member__report({ task: "${task}", status: "working", ` +
							`summary: "进展：回归用例已补充", artifacts: [{ path: "tests/login.test.ts", action: "created" }] }); return r;`,
					}),
				],
				{ stopReason: "toolUse" },
			),
			fauxAssistantMessage([fauxText("已汇报进展。")]),
		]);
		const asked = await h.ask("补充登录回归用例。", context);
		assert.equal(asked.status, "done");

		const results = h.results();
		assert.ok(results.length > 0, "the script's result reached the model");
		assert.equal(results[0]!.isError, false, results[0]!.text);
		assert.ok(results[0]!.text.includes('"status":"working"'), results[0]!.text);
		assert.ok(results[0]!.text.includes('"notified":false'), results[0]!.text);

		const state = await asServer(async (ctx) => {
			const ref = await ctx.get(TaskKind.contract, { workspace: h.workspace, thing: task });
			try {
				return {
					status: ref.status!.value,
					summary: ref.summary!.value,
					artifacts: ref.artifacts!.value,
					seq: ref.seq!.value,
				};
			} finally {
				ref.release();
			}
		});
		assert.equal(state.status, "working");
		assert.equal(state.summary, "进展：回归用例已补充");
		assert.deepEqual(state.artifacts, [{ path: "tests/login.test.ts", action: "created" }]);
		assert.equal(state.seq, 1);
	});
});

describe("the capability prompt section", () => {
	it("renders a member's toolbox and knowledge base into its session's prompt", async () => {
		const member = await asServer(async (ctx) => {
			const things = await ctx.get(Things, {});
			const { thing } = await makeThing(
				things,
				MemberKind,
				{
					workspace: h.workspace,
					name: "开发工程师",
					input: {
						role: "开发工程师",
						blurb: "负责实现改动。",
						team: h.workspace,
						session: h.session,
						assistant: false,
						order: 1,
					},
					by: { kind: "person", person: owner.person },
				},
				ctx,
			);
			return thing as MemberId;
		});
		const config = await asServer(async (ctx) => {
			const things = await ctx.get(Things, {});
			const { thing } = await makeThing(
				things,
				MemberConfigKind,
				{
					workspace: h.workspace,
					name: "开发工程师 · 能力配置",
					input: {
						member,
						session: h.session,
						toolbox: [{ id: "tool-1" as ToolId, kind: "skill", name: "代码审查", detail: "审查改动" }],
						knowledge: [
							{
								id: "know-1" as KnowledgeId,
								kind: "link",
								title: "团队规范",
								target: "https://example.com/norms",
							},
						],
					},
					by: { kind: "person", person: owner.person },
				},
				ctx,
			);
			return thing;
		});
		await h.held(member, (held) => held.granted.has("read"), context);
		await h.held(config, (held) => held.granted.has("read"), context);
		h.respond([fauxAssistantMessage([fauxText("明白。")])]);
		const asked = await h.ask("查看能力配置。", context);
		assert.equal(asked.status, "done");
		const section = h.sections().get("team-toolbox-knowledge") ?? "";
		assert.ok(section.includes("代码审查"), section);
		assert.ok(section.includes("审查改动"), section);
		assert.ok(section.includes("团队规范"), section);
		assert.ok(section.includes("https://example.com/norms"), section);
	});
});
