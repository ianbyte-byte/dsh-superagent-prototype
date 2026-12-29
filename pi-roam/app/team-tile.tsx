// The Agent Team tile on Home: it opens the Agent Team app.

import { homePath, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { HomeTileProps, PixelGlyph } from "@earendil-works/pi-roam/v1/web/home";
import { useLayoutEffect } from "react";
import { AgentTeamApp } from "../contract.ts";
import { messages } from "../messages.ts";

/** A team on the brand's pixel grid: the assistant above three members. */
const TEAM: PixelGlyph = {
	columns: 5,
	cells: [
		[0, 2, "coral"],
		[2, 0, "blue"],
		[2, 2, "blue"],
		[2, 4, "blue"],
		[4, 2, "yellow"],
	],
};

/** Tells Home the tile before the page paints, and draws nothing itself. */
export function TeamTile({ onTile }: HomeTileProps) {
	const { t } = useMessages(messages);
	const title = t("homeTile");
	useLayoutEffect(() => {
		onTile({ title, glyph: TEAM, path: homePath([], AgentTeamApp) });
	}, [onTile, title]);
	return null;
}
