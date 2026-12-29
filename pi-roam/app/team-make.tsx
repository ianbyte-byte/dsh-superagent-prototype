// The team's make form (`TeamMake`): its working folder, the model its sessions start with, and Private. The model
// is prefilled from the nearest defaults the person reads and sent as shown, never left to the server's nearest
// defaults, which may be ones the person can't read. A pick is kept as made: the make, checking the machine rule,
// refuses a bad one, never a silent switch to this device.

import type { Location, ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import {
	ErrorLine,
	type MakeProps,
	PrivateChoice,
	RowList,
	useMakeState,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { ModelPicker, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { LocationPicker, useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { useState } from "react";
import type { TeamInput } from "../contract.ts";
import { messages } from "../messages.ts";

/** The team's make form: folder, model and Private. */
export function TeamMake({ workspace, onState }: MakeProps<TeamInput>) {
	const { t } = useMessages(messages);
	const held = useSessionModels(workspace, "new");
	const models = held.kind === "ready" ? held.rows : undefined;
	const nearest = useNearestDefaults(workspace);
	const defaults = nearest.kind === "ready" ? nearest.defaults : undefined;
	const [location, setLocation] = useState<Location | null>(null);
	// Untouched, it shows the nearest readable defaults' model, and that is what is sent.
	const [model, setModel] = useState<ModelChoice | null | undefined>(undefined);
	const shownModel = model === undefined ? (defaults?.model ?? null) : model;
	const [priv, setPrivate] = useState(false);
	useMakeState(
		onState,
		() =>
			nearest.kind === "loading"
				? { kind: "waiting" }
				: nearest.kind === "failed"
					? { kind: "missing", line: nearest.error }
					: location === null
						? { kind: "missing", line: t("chooseFolder") }
						: shownModel === null
							? { kind: "missing", line: t("chooseModel") }
							: {
									kind: "ready",
									input: {
										folder: location.folder,
										machine: location.machine,
										model: shownModel,
										...(priv ? { private: true } : {}),
									},
								},
		[nearest, location, shownModel, priv, t],
	);
	return (
		<div data-agent-team-make="">
			<RowList>
				<ValueRow
					control={
						<LocationPicker
							empty={messages.message("chooseFolder")}
							look="row"
							onChange={setLocation}
							value={location}
							workspace={workspace}
						/>
					}
					data={{ "data-agent-team-folder": "" }}
					label={t("folder")}
				/>
				<ModelPicker models={models} onChange={setModel} value={shownModel} variant="rows" />
				<PrivateChoice checked={priv} onChange={setPrivate} />
			</RowList>
			{held.kind === "failed" || held.kind === "unavailable" ? (
				<ErrorLine text={held.kind === "failed" ? held.error : held.why} />
			) : null}
		</div>
	);
}
