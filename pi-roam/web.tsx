// The Agent Team plugin on the page: the team workspace's page and make form, the Agent Team app, its tile on
// Home, and its texts in the reader's language.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { appView, GroupIcon, workspacePage } from "@earendil-works/pi-roam/v1/web";
import { homePart } from "@earendil-works/pi-roam/v1/web/home";
import { AgentTeamAppView } from "./app/app-view.tsx";
import { agentTeamRoute } from "./app/route.ts";
import { TeamMake } from "./app/team-make.tsx";
import { TeamTile } from "./app/team-tile.tsx";
import { AgentTeamApp, Team } from "./contract.ts";
import { messages } from "./messages.ts";
import { agentTeamPlugin } from "./plugin.ts";

export default defineFacet((_host, self) => {
	workspacePage(self, Team, {
		title: messages.message("kindTeam"),
		icon: GroupIcon,
		make: { component: TeamMake },
	});
	appView(self, {
		id: AgentTeamApp,
		title: messages.message("app"),
		icon: GroupIcon,
		component: AgentTeamAppView,
		route: agentTeamRoute,
	});
	homePart(self, { slot: "tile", part: agentTeamPlugin.id("tile"), component: TeamTile });
	self.contribute(Translations, messages.translations);
});
