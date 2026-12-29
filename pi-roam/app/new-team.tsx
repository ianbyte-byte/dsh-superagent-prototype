// The New team sheet's form: the name and the team's make form; a make opens the new team in the app. Shared by
// the teams home and the team room's sidebar button.

import { Button, Input, Stack, Text } from "@earendil-works/elanor-react";
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	type MakeState,
	useAction,
	useLinks,
	useMessages,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import { Team, type TeamInput } from "../contract.ts";
import { messages } from "../messages.ts";
import { TeamMake } from "./team-make.tsx";

/** The New team sheet's form: the name and the team's make form; a make opens the new team in the app. */
export function NewTeamForm({ close }: { readonly close: () => void }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const action = useAction();
	// The Pi workspace's real id: session models, nearest defaults and the folder picker are asked at a place, not at
	// the `PI_WORKSPACE` sentinel (`""`).
	const place = useWorkspace(PI_WORKSPACE, ["info"]);
	const parent = place.kind === "ready" ? place.held.data.info.workspace : undefined;
	const [name, setName] = useState(t("defaultTeamName"));
	const [state, setState] = useState<MakeState<TeamInput>>({ kind: "waiting" });
	// Whether this opening is still shown: false once its sheet closed (Back unmounts the form).
	const shown = useRef(false);
	useEffect(() => {
		shown.current = true;
		return () => {
			shown.current = false;
		};
	}, []);
	const make = place.kind === "ready" ? place.held.can.make : undefined;
	const create = async () => {
		if (make === undefined || state.kind !== "ready") return;
		const made = await action.run((ctx) =>
			make.makeWorkspace({ kind: Team.name, name: name.trim() || t("defaultTeamName"), input: state.input }, ctx),
		);
		if (made.kind !== "done" || !shown.current) return;
		links.open({ kind: "workspace", workspace: made.value.workspace });
		close();
	};
	return (
		<Stack gap="small">
			<Input
				aria-label={t("teamName")}
				data-agent-team-name
				disabled={action.pending}
				onChange={(event) => setName(event.currentTarget.value)}
				value={name}
			/>
			{parent === undefined ? (
				<Text>{t("loading")}</Text>
			) : (
				<TeamMake blocked={action.pending} onState={setState} workspace={parent} />
			)}
			<Button
				data-agent-team-create
				disabled={make === undefined || state.kind !== "ready" || name.trim() === ""}
				hierarchy="primary"
				onClick={create}
				pending={action.pending}
			>
				{action.pending ? t("creating") : t("createTeam")}
			</Button>
			<ErrorLine text={action.error} />
		</Stack>
	);
}
