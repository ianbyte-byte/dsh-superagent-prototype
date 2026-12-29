// The member workbench's Team norms tab (团队规范): the team's working norms, the "团队工作规范" instructions thing
// living in the team workspace (every member session reads it through its prompt), editable in place; a team made
// before the thing existed makes it here on the first save. The "chat" banner seeds the team assistant's composer.

import { TextArea } from "@earendil-works/elanor-react";
import { idOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { InstructionsKind } from "@earendil-works/pi-roam/v1/prompt";
import {
	AutoAwesomeIcon,
	ChatBubbleIcon,
	EditIcon,
	ErrorLine,
	InfoIcon,
	useAction,
	useMakeIn,
	useMessages,
	useThing,
	useThings,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../messages.ts";
import { DEFAULT_NORMS } from "../roster.ts";
import styles from "./agent-team.module.css";

/** The Team norms tab: the team's working norms, editable in place. */
export function NormsTab({
	team,
	onGoChat,
}: {
	readonly team: WorkspaceId;
	readonly onGoChat: (text: string) => void;
}) {
	const { t } = useMessages(messages);
	const makeIn = useMakeIn();
	const action = useAction();
	const instructions = useThings(team, { kind: InstructionsKind, from: "here" });
	const row =
		instructions.kind === "ready" ? instructions.rows.find((each) => each.name === "团队工作规范") : undefined;
	const hold = useThing(InstructionsKind, team, row === undefined ? undefined : idOf(InstructionsKind, row), ["text"]);
	const text = hold.kind === "ready" ? hold.held.data.text : DEFAULT_NORMS;
	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState("");
	// Saving edits the norms thing, or makes one only when the list answered and the team has none yet.
	const missing = instructions.kind === "ready" && row === undefined;
	const edit = hold.kind === "ready" ? hold.held.can.edit : undefined;
	const canSave = edit !== undefined || missing;
	const save = async () => {
		const next = draft.trim();
		if (next === "" || !canSave) return;
		const result =
			edit !== undefined
				? await action.run((ctx) => edit.set({ text: next }, ctx))
				: await action.run((ctx) =>
						makeIn(team, InstructionsKind, { name: "团队工作规范", input: { text: next } }, ctx),
					);
		if (result.kind === "done") setEditing(false);
	};
	return (
		<div className={styles.tabPane} data-agent-team-norms="">
			<div className={styles.banner}>
				<AutoAwesomeIcon />
				<span className={styles.bannerText}>{t("bannerNorms")}</span>
				<button
					type="button"
					className={styles.goChatBtn}
					data-agent-team-go-chat="norms"
					onClick={() => onGoChat(t("seedNorms"))}
				>
					<ChatBubbleIcon /> {t("goChat")}
				</button>
			</div>
			<section className={styles.block}>
				<div className={styles.blockHead}>
					<h3 className={styles.blockTitle}>
						{t("teamNormsTitle")} <InfoIcon className={styles.infoIcon} />
					</h3>
					{editing || !canSave ? null : (
						<button
							type="button"
							className={styles.editBtn}
							data-agent-team-edit-norms=""
							onClick={() => {
								setDraft(text);
								setEditing(true);
							}}
						>
							<EditIcon /> {t("edit")}
						</button>
					)}
				</div>
				{editing ? (
					<div className={styles.editArea}>
						<TextArea
							aria-label={t("teamNormsTitle")}
							data-agent-team-norms-input=""
							disabled={action.pending}
							placeholder={t("normsEditPlaceholder")}
							onChange={(event) => setDraft(event.currentTarget.value)}
							rows={7}
							value={draft}
						/>
						<div className={styles.editActions}>
							<button type="button" className={styles.ghostBtn} onClick={() => setEditing(false)}>
								{t("cancel")}
							</button>
							<button
								type="button"
								className={styles.primaryBtn}
								data-agent-team-save-norms=""
								disabled={draft.trim() === "" || !canSave || action.pending}
								onClick={() => void save()}
							>
								{t("save")}
							</button>
						</div>
						<ErrorLine text={action.error} />
					</div>
				) : (
					<p className={styles.blockText} data-agent-team-norms-text="">
						{text}
					</p>
				)}
			</section>
		</div>
	);
}
