// The model selector of the member workbench's Details tab, as Trae CN draws it: a compact "Auto" button at the end of
// the Recent tasks heading opening a popover with the Auto switch (the member session follows the team's default model)
// and the list of built-in models (each with its provider's letter mark, its name and its context window). A pick sets
// the member session's model through the session agent's Configure control; Auto clears it back to the default.

import { idOf, type SessionId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ModelChoice, ThinkingLevel } from "@earendil-works/pi-roam/v1/harness";
import { SessionDefaultsKind } from "@earendil-works/pi-roam/v1/sessions";
import {
	AutoAwesomeIcon,
	CheckIcon,
	ErrorLine,
	KeyboardArrowDownIcon,
	useAction,
	useMessages,
	useThing,
	useThings,
} from "@earendil-works/pi-roam/v1/web";
import { firstOffered, shownChoice, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useMainConversation, useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { messages } from "../messages.ts";
import styles from "./agent-team.module.css";

/** What the model selector reads of the member session's agent thing: its model. */
const AGENT_READ = ["model"] as const;

/** What it reads of the team's Session defaults thing: the model new member sessions follow. */
const DEFAULTS_READ = ["defaults"] as const;

/** The thinking levels from lowest to highest, as pi-ai clamps a choice to the levels its model runs at. */
const LEVELS: readonly ThinkingLevel[] = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

/** One offered model flattened from the provider rows. */
type Option = {
	readonly key: string;
	readonly provider: string;
	readonly providerName: string;
	readonly model: string;
	readonly name: string;
	readonly contextWindow: number;
	readonly thinkingLevels: readonly ThinkingLevel[];
};

/** The thinking level a choice of `asked` runs at on a model offering `levels`: `asked` if offered, else the next
 * higher one, else the highest (pi-ai's clamp). */
function clampLevel(asked: ThinkingLevel | undefined, levels: readonly ThinkingLevel[]): ThinkingLevel {
	if (levels.length === 0) return asked ?? "medium";
	if (asked === undefined) return levels.includes("medium") ? "medium" : (levels[0] ?? "medium");
	const index = LEVELS.indexOf(asked);
	return levels.find((level) => LEVELS.indexOf(level) >= index) ?? levels.at(-1) ?? asked;
}

/** A context window as the list shows it: "128K", "1M". */
function windowLabel(tokens: number): string {
	if (tokens >= 1_000_000) return `${Math.round(tokens / 100_000) / 10}M`;
	if (tokens >= 1000) return `${Math.round(tokens / 1000)}K`;
	return String(tokens);
}

/** The model selector: the "Auto" button and its popover over the member session's model. */
export function ModelSelect({ team, session }: { readonly team: WorkspaceId; readonly session: SessionId }) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState(false);
	const [place, setPlace] = useState<{
		readonly top?: number;
		readonly bottom?: number;
		readonly right: number;
		readonly maxHeight: number;
	} | null>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const agent = useSessionAgent(session, AGENT_READ);
	const mainHold = useMainConversation(session);
	const main = mainHold.kind === "ready" ? mainHold.main : undefined;
	const offered = useSessionModels(session, "own");
	const defaultsRows = useThings(team, { kind: SessionDefaultsKind, from: "here" });
	const defaultsRow = defaultsRows.kind === "ready" ? defaultsRows.rows[0] : undefined;
	const defaultsHold = useThing(
		SessionDefaultsKind,
		team,
		defaultsRow === undefined ? undefined : idOf(SessionDefaultsKind, defaultsRow),
		DEFAULTS_READ,
	);
	const teamModel = defaultsHold.kind === "ready" ? defaultsHold.held.data.defaults.model : null;
	const rows = offered.kind === "ready" ? offered.rows : undefined;
	const options: readonly Option[] = (rows ?? []).flatMap((row) =>
		row.models.map((info) => ({
			key: `${row.provider}/${info.model}`,
			provider: row.provider,
			providerName: row.providerName,
			model: info.model,
			name: info.name,
			contextWindow: info.contextWindow,
			thinkingLevels: info.thinkingLevels,
		})),
	);
	const model = agent.kind === "ready" ? agent.held.data.model : null;
	const configure = agent.kind === "ready" ? agent.held.can.configure : undefined;
	const action = useAction();
	// Auto: the member follows the team's Session defaults model (no model of its own, or the default's own choice).
	const followsDefault =
		model === null ||
		(teamModel !== null && model.provider === teamModel.provider && model.model === teamModel.model);
	const auto = followsDefault;
	const label = auto ? t("modelAuto") : (shownChoice(rows, model)?.name ?? model.model);
	const placePopover = useCallback(() => {
		const rect = buttonRef.current?.getBoundingClientRect();
		if (rect === undefined) return;
		const below = window.innerHeight - rect.bottom - 12;
		const above = rect.top - 12;
		const right = Math.max(8, window.innerWidth - rect.right);
		// Open downward under the button; upward when too little room is below and more is above.
		if (below < 260 && above > below) {
			setPlace({ bottom: window.innerHeight - rect.top + 6, right, maxHeight: Math.max(160, above - 6) });
		} else {
			setPlace({ top: rect.bottom + 6, right, maxHeight: Math.max(160, below - 6) });
		}
	}, []);
	// The popover is fixed to the button's place, so the scrollable workbench body does not clip it.
	useLayoutEffect(() => {
		if (!open) return;
		placePopover();
		const close = () => setOpen(false);
		window.addEventListener("resize", close);
		return () => window.removeEventListener("resize", close);
	}, [open, placePopover]);
	const setModel = async (choice: ModelChoice | null) => {
		if (configure === undefined) return;
		// Name the main conversation: it covers its own setting and (main being the session's) the session default.
		const result = await action.run((ctx) =>
			configure.setModel(main === undefined ? { model: choice } : { conversation: main, model: choice }, ctx),
		);
		if (result.kind === "done") setOpen(false);
	};
	const toggleAuto = () => {
		if (auto) {
			// Auto off: keep the first offered model explicitly.
			const first = firstOffered(rows);
			if (first !== null) void setModel(first);
			return;
		}
		// Auto on: name the team's Session defaults model explicitly (the built-in composer needs a concrete model;
		// a null model shows its "no model chosen" notice even though the worker would fall back to the defaults).
		const fallback = teamModel ?? firstOffered(rows);
		if (fallback !== null) void setModel(fallback);
	};
	const pick = (option: Option) => {
		void setModel({
			provider: option.provider as ModelChoice["provider"],
			model: option.model as ModelChoice["model"],
			thinking: clampLevel(model?.thinking, option.thinkingLevels),
		});
	};
	if (configure === undefined && agent.kind !== "loading") {
		// Read-only (no Configure grant): just the model's name.
		return (
			<span className={styles.modelButton} data-agent-team-model-select="">
				<AutoAwesomeIcon />
				<span>{label}</span>
			</span>
		);
	}
	return (
		<div className={styles.modelSelect} data-agent-team-model-select="">
			<button
				type="button"
				className={styles.modelButton}
				aria-expanded={open}
				aria-haspopup="dialog"
				data-agent-team-model-button=""
				ref={buttonRef}
				onClick={() => setOpen((value) => !value)}
			>
				<AutoAwesomeIcon />
				<span>{label}</span>
				<KeyboardArrowDownIcon />
			</button>
			{open && place !== null && (
				<>
					<button
						type="button"
						className={styles.menuBackdrop}
						aria-label={t("close")}
						onClick={() => setOpen(false)}
					/>
					<div
						className={styles.modelPopover}
						data-agent-team-model-popover=""
						role="dialog"
						aria-label={t("modelAuto")}
						style={{ top: place.top, bottom: place.bottom, right: place.right, maxHeight: place.maxHeight }}
					>
						<div className={styles.modelPopoverHead}>
							<span className={styles.modelAutoLabel}>
								<AutoAwesomeIcon />
								<span>{t("modelAuto")}</span>
							</span>
							<button
								type="button"
								role="switch"
								aria-checked={auto}
								aria-label={t("modelAuto")}
								className={styles.modelSwitch}
								data-agent-team-model-auto=""
								disabled={action.pending}
								onClick={toggleAuto}
							>
								<span className={styles.modelSwitchKnob} />
							</button>
						</div>
						<div className={styles.modelDivider} />
						<div className={styles.modelSectionLabel}>{t("builtInModels")}</div>
						{offered.kind === "failed" ? (
							<div className={styles.modelEmpty}>
								<ErrorLine text={offered.error} />
							</div>
						) : options.length === 0 ? (
							<div className={styles.modelEmpty}>
								{offered.kind === "loading" ? t("loadingModels") : t("noModelsOffered")}
							</div>
						) : (
							<ul className={styles.modelList} aria-label={t("builtInModels")}>
								{options.map((option) => {
									const selected =
										model !== null && model.provider === option.provider && model.model === option.model;
									return (
										<li key={option.key}>
											<button
												type="button"
												aria-pressed={selected}
												className={styles.modelOption}
												data-active={selected ? "" : undefined}
												data-agent-team-model-option={option.key}
												title={`${option.providerName} · ${option.model}`}
												disabled={action.pending}
												onClick={() => pick(option)}
											>
												<span className={styles.modelLetter} aria-hidden="true">
													{option.providerName.slice(0, 1).toUpperCase()}
												</span>
												<span className={styles.modelOptionName}>{option.name}</span>
												{selected ? (
													<span className={styles.modelCheck} aria-hidden="true">
														<CheckIcon />
													</span>
												) : null}
												<span className={styles.modelMeta}>
													{option.contextWindow > 0 ? windowLabel(option.contextWindow) : ""}
												</span>
											</button>
										</li>
									);
								})}
							</ul>
						)}
						<ErrorLine text={action.error} />
					</div>
				</>
			)}
		</div>
	);
}
