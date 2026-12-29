// The member workbench's Computer tab (电脑): where the member's session works — its machine, folder, model and the
// session itself — read from the session's agent thing and its chosen location.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { ComputerIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMachines } from "@earendil-works/pi-roam/v1/web/environments";
import { useConversationLocation, useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import { messages } from "../messages.ts";
import styles from "./agent-team.module.css";
import type { MemberView } from "./model.ts";

/** The Computer tab: the computer, working folder, model and session of the member's conversation. */
export function ComputerTab({ member }: { readonly member: MemberView }) {
	const { t } = useMessages(messages);
	const where = useConversationLocation(member.session as SessionId, undefined);
	const machines = useMachines(member.session);
	const agent = useSessionAgent(member.session, ["model"]);
	const chosen = where.kind === "ready" ? where.chosen : null;
	const machine =
		chosen !== null && machines.kind === "ready"
			? (machines.rows.find((row) => row.machine === chosen.machine)?.name ?? chosen.machine)
			: undefined;
	const model = agent.kind === "ready" ? agent.held.data.model : null;
	return (
		<div className={styles.tabPane} data-agent-team-computer="">
			<div className={styles.computerCard}>
				<div className={styles.computerHead}>
					<span className={styles.computerIcon} aria-hidden="true">
						<ComputerIcon />
					</span>
					<div className={styles.computerHeadText}>
						<div className={styles.computerTitle}>{t("computerMachine")}</div>
						<div className={styles.computerHint}>{machine ?? "—"}</div>
					</div>
				</div>
				<dl className={styles.computerRows}>
					<div className={styles.computerRow}>
						<dt>{t("computerFolder")}</dt>
						<dd>
							<code>{chosen?.folder ?? "—"}</code>
						</dd>
					</div>
					<div className={styles.computerRow}>
						<dt>{t("computerModel")}</dt>
						<dd>{model === null || model === undefined ? "—" : `${model.provider} · ${model.model}`}</dd>
					</div>
					<div className={styles.computerRow}>
						<dt>{t("computerSession")}</dt>
						<dd>{member.name}</dd>
					</div>
				</dl>
			</div>
		</div>
	);
}
