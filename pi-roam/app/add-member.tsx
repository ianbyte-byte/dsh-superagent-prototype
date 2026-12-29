// The Add member sheet's form: the new member's name, role, introduction and duties; the team office's `addMember`
// method sets its session, role setting, working method, member thing and capability configuration up as the server.
// A team made before the office kind existed enables it here first.

import { Button, Input, Stack, Text, TextArea } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { Hold } from "@earendil-works/pi-roam/v1/web";
import { ErrorLine, useAction, useMakeIn, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { OfficeKind } from "../contract.ts";
import { messages } from "../messages.ts";

/** The Add member sheet's form. */
export function AddMemberForm({
	team,
	office,
	missing,
	close,
}: {
	readonly team: WorkspaceId;
	readonly office: Hold<typeof OfficeKind.contract, readonly []>;
	/** The team's office list has answered with no office (a team made before the office kind existed). */
	readonly missing: boolean;
	readonly close: () => void;
}) {
	const { t } = useMessages(messages);
	const action = useAction();
	const makeIn = useMakeIn();
	const [name, setName] = useState("");
	const [role, setRole] = useState("");
	const [blurb, setBlurb] = useState("");
	const [duties, setDuties] = useState("");
	const edit = office.kind === "ready" ? office.held.can.edit : undefined;
	const enable = async () => {
		await action.run((ctx) => makeIn(team, OfficeKind, { name: "团队办公室", input: {} }, ctx));
	};
	const submit = async () => {
		if (edit === undefined) return;
		const trimmedName = name.trim();
		const trimmedRole = role.trim();
		const trimmedDuties = duties.trim();
		if (trimmedName === "" || trimmedRole === "" || trimmedDuties === "") return;
		const result = await action.run((ctx) =>
			edit.addMember(
				{
					name: trimmedName,
					role: trimmedRole,
					blurb: blurb.trim() === "" ? trimmedRole : blurb.trim(),
					duties: trimmedDuties,
				},
				ctx,
			),
		);
		if (result.kind === "done") close();
	};
	if (missing || (office.kind !== "loading" && edit === undefined)) {
		return (
			<Stack gap="small">
				<Text>{t("officeMissing")}</Text>
				<Button data-agent-team-enable-office onClick={enable} pending={action.pending}>
					{t("enableOffice")}
				</Button>
				<ErrorLine text={action.error} />
			</Stack>
		);
	}
	if (office.kind === "loading") return <Text>{t("loading")}</Text>;
	return (
		<Stack gap="small">
			<Input
				aria-label={t("memberFormName")}
				data-agent-team-member-name
				disabled={action.pending}
				onChange={(event) => setName(event.currentTarget.value)}
				placeholder={t("memberFormName")}
				value={name}
			/>
			<Input
				aria-label={t("memberFormRole")}
				data-agent-team-member-role
				disabled={action.pending}
				onChange={(event) => setRole(event.currentTarget.value)}
				placeholder={t("memberFormRole")}
				value={role}
			/>
			<Input
				aria-label={t("memberFormBlurb")}
				data-agent-team-member-blurb
				disabled={action.pending}
				onChange={(event) => setBlurb(event.currentTarget.value)}
				placeholder={t("memberFormBlurb")}
				value={blurb}
			/>
			<TextArea
				aria-label={t("memberFormDuties")}
				data-agent-team-member-duties
				disabled={action.pending}
				onChange={(event) => setDuties(event.currentTarget.value)}
				placeholder={t("memberFormDuties")}
				value={duties}
			/>
			<Button
				data-agent-team-add-member-submit
				disabled={name.trim() === "" || role.trim() === "" || duties.trim() === ""}
				hierarchy="primary"
				onClick={submit}
				pending={action.pending}
			>
				{t("addMemberSubmit")}
			</Button>
			<ErrorLine text={action.error} />
		</Stack>
	);
}
