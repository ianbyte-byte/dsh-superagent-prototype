// Pure rules of the Agent Team app: the activity figures counted from a conversation's view, the status and artifact
// words, the clock and the app's address piece.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import { artifactKey, countActivity, formatClock, statusKey } from "../app/activity.ts";
import { agentTeamRoute } from "../app/route.ts";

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
