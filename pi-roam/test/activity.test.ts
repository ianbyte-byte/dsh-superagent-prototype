// Pure rules of the Agent Team app: the activity figures counted from a conversation's view, the status and artifact
// words, the clock and the app's address piece.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import { artifactKey, countActivity, formatClock, statusKey } from "../app/activity.ts";
import type { TaskView } from "../app/model.ts";
import { agentTeamRoute } from "../app/route.ts";
import { buildTimeline, parseReport } from "../app/timeline.ts";
import type { MemberId, TaskId } from "../contract.ts";

/** A conversation view with the given tool calls: each [tool name, role]. */
function viewOf(calls: readonly (readonly [string, string])[]): ConversationView {
	return {
		entries: calls.map(([name, role]) => ({
			kind: "pi.assistant",
			model: [
				{
					role,
					content:
						role === "assistant"
							? [
									{ type: "text", text: "working" },
									{ type: "toolCall", id: `call-${name}`, name, arguments: {} },
								]
							: [{ type: "text", text: "hi" }],
				},
			],
		})),
	} as unknown as ConversationView;
}

describe("countActivity", () => {
	it("counts the coding tools' calls of assistant messages only", () => {
		const counts = countActivity(
			viewOf([
				["write", "assistant"],
				["edit", "assistant"],
				["edit", "assistant"],
				["read", "assistant"],
				["bash", "assistant"],
				["bash", "user"],
				["pi__tools__coding__write", "assistant"],
			]),
		);
		assert.deepEqual(counts, { written: 1, edited: 2, read: 1, commands: 1 });
	});

	it("answers zeros for no view", () => {
		assert.deepEqual(countActivity(null), { written: 0, edited: 0, read: 0, commands: 0 });
	});
});

describe("words", () => {
	it("names each status and artifact action", () => {
		assert.deepEqual((["queued", "working", "done", "blocked", "failed"] as const).map(statusKey), [
			"statusQueued",
			"statusWorking",
			"statusDone",
			"statusBlocked",
			"statusFailed",
		]);
		assert.deepEqual((["created", "edited", "deleted"] as const).map(artifactKey), [
			"artifactActionCreated",
			"artifactActionEdited",
			"artifactActionDeleted",
		]);
	});

	it("formats a clock time as HH:MM", () => {
		assert.equal(formatClock(new Date(2026, 11, 29, 9, 5).getTime()), "09:05");
		assert.equal(formatClock(new Date(2026, 11, 29, 17, 36).getTime()), "17:36");
	});
});

describe("agentTeamRoute", () => {
	it("parses the four screens and refuses anything else", () => {
		assert.deepEqual(agentTeamRoute.parse([]), { value: "team", inner: [] });
		assert.deepEqual(agentTeamRoute.parse(["tasks"]), { value: "tasks", inner: [] });
		assert.deepEqual(agentTeamRoute.parse(["artifacts"]), { value: "artifacts", inner: [] });
		assert.deepEqual(agentTeamRoute.parse(["flow"]), { value: "flow", inner: [] });
		assert.equal(agentTeamRoute.parse(["elsewhere"]), undefined);
	});

	it("formats the team chat as no segment and the others as their name", () => {
		assert.deepEqual(agentTeamRoute.format("team"), []);
		assert.deepEqual(agentTeamRoute.format("tasks"), ["tasks"]);
		assert.deepEqual(agentTeamRoute.format("artifacts"), ["artifacts"]);
		assert.deepEqual(agentTeamRoute.format("flow"), ["flow"]);
	});
});

describe("the chat timeline", () => {
	it("splits a member's report message into its task's title, outcome and body", () => {
		assert.deepEqual(parseReport("任务 t1「组件分析」已完成：\n完成。\n\n产物：\n- [created] docs/a.md"), {
			title: "组件分析",
			label: "已完成",
			text: "完成。\n\n产物：\n- [created] docs/a.md",
		});
		assert.equal(parseReport("普通消息"), undefined);
	});

	it("orders inputs, task pills, answers, reports and file cards by time", () => {
		const session = "s1" as SessionId;
		const task = {
			id: "t1" as TaskId,
			title: "组件分析",
			brief: "梳理组件。",
			member: "m1" as MemberId,
			memberName: "架构师",
			memberSession: "s2" as SessionId,
			assistantSession: session,
			status: "done",
			summary: "完成。",
			artifacts: [{ path: "docs/a.md", action: "created" }],
			createdAt: 1500,
			updatedAt: 3500,
		} as unknown as TaskView;
		const view = {
			entries: [
				{
					id: 1,
					kind: "pi.harness.input",
					data: { author: { kind: "person", person: "p1", name: "Chung" } },
					model: [
						{
							role: "user",
							content: [
								{ type: "text", text: '<sender kind="person" person="p1" name="Chung"/>' },
								{ type: "text", text: "请让架构师梳理组件。" },
							],
							timestamp: 1000,
						},
					],
				},
				{
					id: 2,
					kind: "pi.assistant",
					model: [{ role: "assistant", content: [{ type: "text", text: "已派给架构师。" }], timestamp: 2000 }],
				},
				{
					id: 3,
					kind: "pi.harness.input",
					data: { author: { kind: "agent", session: "s2", name: "架构师" } },
					model: [
						{
							role: "user",
							content: [
								{ type: "text", text: '<sender kind="agent" session="s2" name="架构师"/>' },
								{ type: "text", text: "任务 t1「组件分析」已完成：\n完成。" },
							],
							timestamp: 3000,
						},
					],
				},
			],
		} as unknown as ConversationView;
		const items = buildTimeline({ view, tasks: [task], mode: "assistant", session });
		assert.deepEqual(
			items.map((item) => item.kind),
			["user", "task", "assistant", "report", "file"],
		);
		const user = items[0]!;
		assert.equal(user.kind === "user" ? user.text : "", "请让架构师梳理组件。");
		const report = items[3]!;
		assert.equal(report.kind === "report" ? report.title : "", "组件分析");
		// A member's chat draws the assistant's message as a note, and no task pills.
		const memberItems = buildTimeline({ view, tasks: [task], mode: "member", session: "s2" as SessionId });
		assert.deepEqual(
			memberItems.map((item) => item.kind),
			["user", "assistant", "note"],
		);
	});
});
