// The Agent Team app in a real page on a real server: at home the teams list opens a team; the team room shows the
// rail with the assistant and the five specialists, the assistant's chat and the workbench; the three overview
// screens switch from the rail and come back to the chat. A component test: no session worker is opened (the team
// has no model), so the team assistant's chat shows its transcript without a run.

import assert from "node:assert/strict";
import { it } from "node:test";
import type { KindName, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { AgentTeamApp, TaskKind, Team } from "../contract.ts";
import { ROSTER } from "../roster.ts";

/** The page the address shows, as the page frame draws it. */
function Shown() {
	return <PageView current page={usePageView()} />;
}

/** Whether the page shows some element whose text is exactly `text`. */
function shows(text: string): boolean {
	return [...document.querySelectorAll("body *")].some((node) => node.textContent?.trim() === text);
}

it("opens a team from the home list, shows the team room, and switches between the overview screens and the chat", async () => {
	let team: WorkspaceId | undefined;
	const page = await componentPage({
		as: "owner",
		address: async (world, things) => {
			team = await things.makeWorkspace({
				workspace: world.team,
				kind: Team.name,
				name: "AgentTeam",
				input: { folder: "/tmp", model: null },
				by: { kind: "person", person: world.person },
			});
			return `/?app=${AgentTeamApp}`;
		},
	});
	page.render(<Shown />);
	// At home: the app lists the team the world made.
	const teamLink = await page.screen.findByRole("link", { name: /AgentTeam/ });
	await page.user.click(teamLink);
	await page.loaded();
	// The team room: the rail's team (the assistant and the five specialists), the chat and the workbench.
	await waitFor(
		() => {
			for (const spec of ROSTER) assert.ok(shows(spec.name), `the rail lists ${spec.name}`);
			assert.ok(shows("Team assistant's workbench"), "the workbench title");
		},
		{ timeout: 30000 },
	);
	assert.ok(document.querySelector("[data-agent-team-chat]") !== null, "the chat column");
	assert.ok(document.querySelector("[data-agent-team-workbench]") !== null, "the workbench");
	assert.ok(shows("Pick a task or a team member to see the workbench."), "no task picked yet");

	// A task in the team workspace: the workbench opens on it (title, brief and status) and the task overview lists it.
	const session = await page.things.makeWorkspace({
		workspace: team!,
		kind: "pi.sessions.session" as KindName,
		name: "架构师",
		input: {},
		by: { kind: "person", person: page.person },
	});
	const now = Date.now();
	await page.things.make({
		workspace: team!,
		kind: TaskKind.name as KindName,
		name: "组件分析",
		input: {
			title: "组件分析",
			brief: "梳理 plant-edm 的组件并排序。",
			team,
			member: "member-1",
			memberName: "架构师",
			memberSession: session,
			assistantSession: session,
			status: "working",
			summary: "",
			artifacts: [],
			createdAt: now,
			updatedAt: now,
			seq: 0,
		},
		by: { kind: "person", person: page.person },
	});
	await waitFor(() => assert.ok(shows("组件分析") && shows("梳理 plant-edm 的组件并排序。")), { timeout: 15000 });
	assert.ok(shows("Working"), "the task's status word");
	// The task overview from the rail.
	await page.user.click(document.querySelector('[data-agent-team-nav="tasks"]')!);
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-tasks]") !== null));
	assert.ok(shows("Tasks"));
	assert.ok(document.querySelector("[data-agent-team-task-row]") !== null, "the task overview lists the task");
	await page.screen.findByText("组件分析");
	// The artifact space.
	await page.user.click(document.querySelector('[data-agent-team-nav="artifacts"]')!);
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-artifacts]") !== null));
	assert.ok(shows("Artifacts"));
	// The agent flow: you → the assistant → the specialists.
	await page.user.click(document.querySelector('[data-agent-team-nav="flow"]')!);
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-flow]") !== null));
	assert.ok(document.querySelector('[data-flow-node="user"]') !== null);
	assert.ok(document.querySelector('[data-flow-node="assistant"]') !== null);
	for (const spec of ROSTER.filter((member) => !member.assistant)) {
		assert.ok(
			[...document.querySelectorAll("[data-flow-node]")].some((node) => node.textContent?.includes(spec.name)),
			`the flow names ${spec.name}`,
		);
	}
	// Back to the team chat from the rail.
	await page.user.click(document.querySelector('[data-agent-team-nav="team"]')!);
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-chat]") !== null));
});
