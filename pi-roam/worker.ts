// The Agent Team plugin on a session's worker: the team tools, given by the member things the session's agents hold
// from their team workspace. The team assistant's own session gets `dispatch` and `send`; a specialist's session gets
// `report`. Sessions outside any team hold no member thing and get no tool. All three are behind code mode and the
// main conversation's only (`scope: "main"`).

import { agentTool, arr, defineFacet, invalid, obj, opt, str } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	type HeldThing,
	thingHarness,
} from "@earendil-works/pi-roam/v1/worker/harness";
import {
	Artifact,
	DispatchResult,
	type MemberId,
	MemberKind,
	ReportResult,
	ReportStatus,
	SendResult,
	TaskId,
	TaskKind,
} from "./contract.ts";
import { DISPATCH_TOOL, REPORT_TOOL, SEND_TOOL } from "./roster.ts";

/** The namespace's one line in every request's code-mode section. */
const TEAM_DESCRIPTION =
	"Agent Team: the team assistant dispatches tasks to team members in their own sessions, and members report task results.";

export default defineFacet((_host, self) => {
	thingHarness(self, MemberKind, (things, objects) => {
		const here = objects.here.info.value.workspace;
		// The member whose session this is: the team's members come down from the team workspace above the session.
		const me = things.find((held) => held.ref.session?.value === here);
		if (me === undefined) return {};
		if (me.ref.assistant?.value === true) {
			return {
				description: TEAM_DESCRIPTION,
				instructions: assistantInstructions(things),
				tools: [dispatchTool(things, me), sendTool(things, me)],
			};
		}
		return {
			description: TEAM_DESCRIPTION,
			instructions:
				`Call \`await tools.${REPORT_TOOL}({ task, status, summary, artifacts })\` to report on a task the team ` +
				"assistant dispatched to you: `task` is the task id from the dispatched message, `status` is working, done, " +
				"blocked or failed, `summary` states the result, checks and risks, and `artifacts` lists files created, " +
				"edited or deleted as { path, action }.",
			tools: [reportTool()],
		};
	});
});

/** What the team assistant's namespace instructions say: the two tools, the member names and the task id in reports. */
function assistantInstructions(things: readonly HeldThing<typeof MemberKind>[]): string {
	const names = things
		.filter((held) => !held.ref.assistant?.value === true)
		.map((held) => held.ref.name.value)
		.join("、");
	return (
		`Call \`await tools.${DISPATCH_TOOL}({ member, title, brief })\` to dispatch a task to one member (member is a ` +
		`member name: ${names}) and \`await tools.${SEND_TOOL}({ member, text })\` to forward a follow-up to a member. ` +
		"A dispatched task's id is in the member's message and in the tool's answer; the member reports back to you."
	);
}

/** The member `name` names among the team's members, refused with the names that exist when none does. */
function resolveMember(things: readonly HeldThing<typeof MemberKind>[], name: string): MemberId {
	const wanted = name.trim();
	const found = things.find((held) => held.ref.name.value === wanted);
	if (found !== undefined) return found.thing;
	const names = things
		.filter((held) => !held.ref.assistant?.value === true)
		.map((held) => held.ref.name.value)
		.join(", ");
	throw invalid("args", `agent-team: no team member named "${name}". Members: ${names}`);
}

/** `dispatch`: the team assistant's tool that makes a task and sends it to a member's session. */
function dispatchTool(things: readonly HeldThing<typeof MemberKind>[], assistant: HeldThing<typeof MemberKind>) {
	const names = things
		.filter((held) => !held.ref.assistant?.value === true)
		.map((held) => held.ref.name.value)
		.join(", ");
	return defineTool({
		name: agentTool(MemberKind.name, "dispatch"),
		description:
			`Dispatches a task to one team member and puts it in front of that member's agent in its own session. ` +
			`\`member\` is a member's name (one of: ${names}); \`title\` is a short task title; \`brief\` states the goal, scope ` +
			"and deliverable. Answers `{ task, member, memberName, session }`.",
		parameters: obj({
			member: str({ min: 1, max: 200 }),
			title: str({ min: 1, max: 200 }),
			brief: str({ min: 1, max: 20_000 }),
		}),
		structuredOutputSchema: DispatchResult,
		scope: "main",
		execute: async ({ member, title, brief }, api, context) => {
			const target = resolveMember(things, member);
			return answered(
				await chord(
					async (ctx) =>
						(await getThingWith(MemberKind, assistant.thing, "coordinate", ctx)).dispatch(
							{ member: target, title, brief, call: String(api.taskId) },
							ctx,
						),
					context,
				),
			);
		},
	});
}

/** `send`: the team assistant's tool that forwards a follow-up message to a member's session. */
function sendTool(things: readonly HeldThing<typeof MemberKind>[], assistant: HeldThing<typeof MemberKind>) {
	const names = things
		.filter((held) => !held.ref.assistant?.value === true)
		.map((held) => held.ref.name.value)
		.join(", ");
	return defineTool({
		name: agentTool(MemberKind.name, "send"),
		description:
			`Sends a follow-up message to a team member's agent in its own session, without making a task. \`member\` is a ` +
			`member's name (one of: ${names}); \`text\` is the message. Answers \`{ member, memberName, session }\`.`,
		parameters: obj({
			member: str({ min: 1, max: 200 }),
			text: str({ min: 1, max: 20_000 }),
		}),
		structuredOutputSchema: SendResult,
		scope: "main",
		execute: async ({ member, text }, api, context) => {
			const target = resolveMember(things, member);
			return answered(
				await chord(
					async (ctx) =>
						(await getThingWith(MemberKind, assistant.thing, "coordinate", ctx)).send(
							{ member: target, text, call: String(api.taskId) },
							ctx,
						),
					context,
				),
			);
		},
	});
}

/** `report`: a member's tool that records a task's status, summary and artifacts and notifies the team assistant. */
function reportTool() {
	return defineTool({
		name: agentTool(MemberKind.name, "report"),
		description:
			"Reports on a task the team assistant dispatched to you: records its status, summary and artifacts, and " +
			"notifies the team assistant on done, blocked or failed. `task` is the task id from the dispatched message; " +
			"`status` is working, done, blocked or failed; `summary` states the result, checks and risks; `artifacts` " +
			"lists files created, edited or deleted as { path, action }. Answers `{ status, notified }`.",
		parameters: obj({
			task: TaskId,
			status: ReportStatus,
			summary: str({ min: 1, max: 20_000 }),
			artifacts: opt(arr(Artifact, { max: 100 })),
		}),
		structuredOutputSchema: ReportResult,
		scope: "main",
		execute: async ({ task, status, summary, artifacts }, _api, context) =>
			answered(
				await chord(
					async (ctx) =>
						(await getThingWith(TaskKind, task, "outcome", ctx)).report(
							{ status, summary, ...(artifacts === undefined ? {} : { artifacts }) },
							ctx,
						),
					context,
				),
			),
	});
}
