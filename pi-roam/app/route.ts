// The Agent Team app's piece of the address: none is the team chat with the workbench, or one of the three
// overview screens (tasks, artifacts, agent flow).

import type { RouteShape } from "@earendil-works/pi-roam/v1/web";

/** What the app shows: the team chat, the task overview, the artifact space or the agent flow. */
export type TeamMode = "team" | "tasks" | "artifacts" | "flow";

/** The app's piece: no segment (the team chat), "tasks", "artifacts" or "flow". */
export const agentTeamRoute: RouteShape<TeamMode> = {
	parse: (segments) => {
		const [first, ...inner] = segments;
		if (first === undefined) return { value: "team", inner };
		if (first === "tasks" || first === "artifacts" || first === "flow") return { value: first, inner };
		return undefined;
	},
	format: (value) => (value === "team" ? [] : [value]),
};
