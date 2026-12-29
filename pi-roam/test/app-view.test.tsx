// The Agent Team app in a real page on a real server: the teams home opens a team; the team room shows the rail
// (pinned assistant, agent team), the team assistant's chat and the workbench; the workbench's Details tab lists the
// recent tasks and artifacts and opens a task tab; the Capabilities tab edits the role setting and adds toolbox and
// knowledge items; the Team norms tab edits the team's working norms; the Computer tab shows the session's computer.
// A component test: no session worker is opened (the team has no model).

import assert from "node:assert/strict";
import { it } from "node:test";
import type { KindName, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { AgentTeamApp, TaskKind, Team } from "../contract.ts";
import { DEFAULT_NORMS, ROSTER } from "../roster.ts";

/** The page the address shows, as the page frame draws it. */
function Shown() {
	return <PageView current page={usePageView()} />;
}

/** Whether the page shows some element whose text is exactly `text`. */
function shows(text: string): boolean {
	return [...document.querySelectorAll("body *")].some((node) => node.textContent?.trim() === text);
}

/** Waits for selector's element to be on the page and enabled, then clicks it as a person. */
async function press(page: { readonly user: { click: (element: Element) => Promise<void> } }, selector: string) {
	await waitFor(
		() => {
			const element = document.querySelector(selector) as (HTMLElement & { readonly disabled?: boolean }) | null;
			assert.ok(element !== null, `${selector} is on the page`);
			assert.notEqual(element.disabled, true, `${selector} is enabled`);
		},
		{ timeout: 15000 },
	);
	await page.user.click(document.querySelector(selector)!);
}

it("opens a team, shows its workbench tabs, opens a task and configures capabilities and team norms", async () => {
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
	// The team room: the rail (pinned assistant and the five specialists), the chat pill and the workbench.
	await waitFor(
		() => {
			assert.ok(shows("Pinned"), "the pinned section");
			assert.ok(shows("Agent team"), "the agent team section");
			for (const spec of ROSTER) assert.ok(shows(spec.name), `the rail lists ${spec.name}`);
			assert.ok(shows("Team assistant's workbench"), "the workbench tab");
			assert.ok(document.querySelector("[data-agent-team-profile]") !== null, "the profile card");
			assert.ok(document.querySelector("[data-agent-team-chat-pill]") !== null, "the chat pill");
		},
		{ timeout: 30000 },
	);

	// Details tab: recent tasks and artifacts start empty.
	assert.ok(shows("Recent tasks"));
	assert.ok(shows("Recent artifacts"));
	assert.ok(shows("Waiting for your plan—ready to start"), "the empty tasks title");
	assert.ok(shows("Assign work in the chat—progress will sync here"), "the empty tasks hint");
	assert.ok(shows("Results will stay here"), "the empty artifacts title");

	// The model selector at the Recent tasks heading: the Auto button opens its popover with the Auto switch.
	const modelButton = document.querySelector("[data-agent-team-model-button]");
	assert.ok(modelButton !== null, "the model selector button");
	await page.user.click(modelButton);
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-model-popover]") !== null));
	assert.ok(document.querySelector("[data-agent-team-model-auto]") !== null, "the Auto switch");
	assert.ok(shows("Built-in models"), "the built-in models label");
	// Close it through its backdrop (the backdrop covers the button while the popover is open).
	const backdrop = document.querySelector('[data-agent-team-model-select] button[aria-label="Close"]');
	assert.ok(backdrop !== null, "the popover's backdrop");
	await page.user.click(backdrop);
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-model-popover]") === null));

	// A task in the team workspace: the Details tab lists it and a press opens its tab in the workbench.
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
			artifacts: [{ path: "docs/plant-edm.md", action: "created" }],
			createdAt: now,
			updatedAt: now,
			seq: 0,
		},
		by: { kind: "person", person: page.person },
	});
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-recent-task]") !== null), {
		timeout: 15000,
	});
	assert.ok(shows("组件分析"), "the recent task's title");
	assert.ok(document.querySelector("[data-agent-team-recent-artifact]") !== null, "the recent artifact");
	await press(page, "[data-agent-team-recent-task]");
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-task]") !== null));
	assert.ok(shows("Working"), "the task's status word");
	assert.ok(shows("梳理 plant-edm 的组件并排序。"), "the task's brief");
	// The task tab's member conversation uses the same built-in composer, with its attach control.
	await waitFor(
		() => {
			assert.ok(document.querySelector("[data-agent-team-task] [data-composer]") !== null, "the member composer");
			assert.ok(
				document.querySelector("[data-agent-team-task] [data-composer-attach]") !== null,
				"the member attach control",
			);
		},
		{ timeout: 15000 },
	);
	// Back to the member's workbench from its tab.
	await press(page, '[data-agent-team-wb-tab="member"]');
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-profile]") !== null));

	// Capabilities tab: role setting, toolbox and knowledge base.
	await press(page, '[data-agent-team-subtab="ability"]');
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-ability]") !== null));
	assert.ok(shows("Role setting"));
	assert.ok(shows("Toolbox"));
	assert.ok(shows("Knowledge base"));
	const roleText = document.querySelector("[data-agent-team-role-text]")?.textContent ?? "";
	assert.ok(roleText.includes("团队助理"), "the role setting text");
	assert.ok(shows("Equip it with tools and skills"));
	assert.ok(shows("Build its knowledge base"));

	// Add a toolbox item through its sheet (the add button shows once the member's configuration is read).
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-add-tool]") !== null));
	await press(page, "[data-agent-team-add-tool]");
	const toolName = await page.screen.findByLabelText("Name");
	await page.user.type(toolName, "代码审查");
	await press(page, "[data-agent-team-tool-submit]");
	await waitFor(() => assert.ok(document.querySelector('[data-agent-team-tool="代码审查"]') !== null), {
		timeout: 15000,
	});
	// Add a knowledge item through its sheet.
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-add-knowledge]") !== null));
	await press(page, "[data-agent-team-add-knowledge]");
	await press(page, '[data-agent-team-knowledge-kind="link"]');
	await page.user.type(await page.screen.findByLabelText("Title"), "团队规范");
	await page.user.type(await page.screen.findByLabelText("Link"), "https://example.com/norms");
	await press(page, "[data-agent-team-knowledge-submit]");
	await waitFor(() => assert.ok(document.querySelector('[data-agent-team-knowledge="团队规范"]') !== null), {
		timeout: 15000,
	});

	// "Chat" seeds the team assistant's built-in composer with a configuration request.
	await press(page, '[data-agent-team-go-chat="ability"]');
	await waitFor(
		() => {
			const field = document.querySelector("[data-agent-team-chat] [data-message]");
			assert.ok((field?.textContent ?? "").includes("团队助理"), "the composer is seeded");
			assert.ok(document.querySelector("[data-agent-team-chat] [data-composer]") !== null, "the built-in composer");
			assert.ok(
				document.querySelector("[data-agent-team-chat] [data-composer-attach]") !== null,
				"the attach control",
			);
		},
		{ timeout: 15000 },
	);

	// Team norms tab: the team's working norms, edited in place.
	await press(page, '[data-agent-team-subtab="norms"]');
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-norms]") !== null));
	const normsText = document.querySelector("[data-agent-team-norms-text]")?.textContent ?? "";
	assert.equal(normsText, DEFAULT_NORMS);
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-edit-norms]") !== null));
	await press(page, "[data-agent-team-edit-norms]");
	await page.user.type(document.querySelector("[data-agent-team-norms-input]")!, "\n补充一条约定。");
	await press(page, "[data-agent-team-save-norms]");
	await waitFor(
		() => {
			const text = document.querySelector("[data-agent-team-norms-text]")?.textContent ?? "";
			assert.ok(text.includes("补充一条约定。"), "the norms are saved");
		},
		{ timeout: 15000 },
	);

	// Computer tab: the member's computer, folder, model and session.
	await press(page, '[data-agent-team-subtab="computer"]');
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-computer]") !== null));
	assert.ok(shows("Computer"));
	assert.ok(shows("Working folder"));
	assert.ok(shows("Model"));

	// The overview screens from the rail, then back to the chat from the brand.
	await press(page, '[data-agent-team-nav="tasks"]');
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-tasks]") !== null));
	assert.ok(document.querySelector("[data-agent-team-task-row]") !== null, "the task overview lists the task");
	assert.strictEqual(document.querySelectorAll("[data-agent-team-column]").length, 4, "the board's four columns");
	for (const label of ["In progress", "Completed", "Blocked", "Failed"])
		assert.ok(shows(label), `the column ${label}`);
	await press(page, '[data-agent-team-nav="artifacts"]');
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-artifacts]") !== null));
	assert.ok(document.querySelector("[data-agent-team-artifact]") !== null, "the artifact space lists the artifact");
	assert.ok(shows("Created by me"), "the artifacts' own tab");
	await press(page, '[data-agent-team-nav="flow"]');
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-flow]") !== null));
	assert.ok(document.querySelector("[data-agent-team-flow-task]") !== null, "the flow lists the task");
	assert.ok(document.querySelector("[data-agent-team-flow-new]") !== null, "the New flow button");
	await press(page, "[data-agent-team-member]");
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-chat]") !== null));

	// The brand menu: the app home entry goes back to the teams home, beside the teams to switch to.
	await press(page, "[data-agent-team-brand]");
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-team-menu]") !== null));
	assert.ok(document.querySelector("[data-agent-team-pi-home]") !== null, "the Pi Roam home entry");
	assert.ok(document.querySelector("[data-agent-team-app-home]") !== null, "the app home entry");
	assert.ok(document.querySelector("[data-agent-team-team]") !== null, "a team entry");
	await press(page, "[data-agent-team-app-home]");
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-home]") !== null));
	await waitFor(() => assert.ok(document.querySelector("[data-agent-team-row]") !== null), { timeout: 15000 });
});
