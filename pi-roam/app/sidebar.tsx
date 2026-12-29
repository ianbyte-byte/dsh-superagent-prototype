// The Agent Team app's left rail: the team's name, the three overview screens (tasks, artifacts, agent flow), and
// the team's assistant and members, each with its latest task and live run state.

import {
	AutoAwesomeIcon,
	CallSplitIcon,
	ChatBubbleIcon,
	FolderOpenIcon,
	GroupIcon,
	useMessages,
	useWorkspace,
	ViewAgendaIcon,
} from "@earendil-works/pi-roam/v1/web";
import type { ComponentType } from "react";
import { useMemo } from "react";
import { messages } from "../messages.ts";
import { formatClock, statusKey } from "./activity.ts";
import styles from "./agent-team.module.css";
import type { MemberView, Picked, TaskView } from "./model.ts";
import type { TeamMode } from "./route.ts";

type NavKey = "navChat" | "navTasks" | "navArtifacts" | "navFlow";

const NAV: readonly { readonly mode: TeamMode; readonly key: NavKey; readonly Icon: ComponentType }[] = [
	{ mode: "team", key: "navChat", Icon: ChatBubbleIcon },
	{ mode: "tasks", key: "navTasks", Icon: ViewAgendaIcon },
	{ mode: "artifacts", key: "navArtifacts", Icon: FolderOpenIcon },
	{ mode: "flow", key: "navFlow", Icon: CallSplitIcon },
];

/** The left rail: the team's name and navigation, then its agent team. */
export function Sidebar({
	teamName,
	mode,
	onMode,
	members,
	tasks,
	picked,
	onPickMember,
}: {
	readonly teamName: string;
	readonly mode: TeamMode;
	readonly onMode: (mode: TeamMode) => void;
	readonly members: readonly MemberView[];
	readonly tasks: readonly TaskView[];
	readonly picked: Picked;
	readonly onPickMember: (member: MemberView) => void;
}) {
	const { t } = useMessages(messages);
	const sorted = useMemo(() => [...members].sort((a, b) => a.order - b.order), [members]);
	// Each member's newest task, for its line and time in the list.
	const latest = useMemo(() => {
		const map = new Map<string, TaskView>();
		for (const task of [...tasks].sort((a, b) => b.createdAt - a.createdAt)) {
			if (!map.has(task.member)) map.set(task.member, task);
		}
		return map;
	}, [tasks]);
	return (
		<aside className={styles.sidebar} data-agent-team-sidebar="">
			<button type="button" className={styles.brand} onClick={() => onMode("team")}>
				<span className={styles.brandMark} aria-hidden="true">
					<GroupIcon />
				</span>
				<span className={styles.brandText}>
					<span className={styles.brandTitle}>{t("brand")}</span>
					<span className={styles.brandTeam}>{teamName}</span>
				</span>
			</button>
			<nav className={styles.nav} aria-label={t("app")}>
				{NAV.map(({ mode: target, key, Icon }) => (
					<button
						key={target}
						type="button"
						className={styles.navItem}
						data-active={mode === target ? "" : undefined}
						data-agent-team-nav={target}
						onClick={() => onMode(target)}
					>
						<Icon />
						<span>{t(key)}</span>
					</button>
				))}
			</nav>
			<div className={styles.sectionHead}>
				<span>{t("members")}</span>
				<span className={styles.count}>{sorted.length}</span>
			</div>
			<div className={styles.members}>
				{sorted.map((member) => (
					<MemberRow
						key={member.id}
						active={
							mode === "team" &&
							(picked?.kind === "member" ? picked.member === member.id : picked === null && member.assistant)
						}
						latest={latest.get(member.id)}
						member={member}
						onPick={() => onPickMember(member)}
					/>
				))}
			</div>
		</aside>
	);
}

/** One member row: its initial, name (with Super Agent for the assistant), latest activity line, time and run dot. */
function MemberRow({
	member,
	latest,
	active,
	onPick,
}: {
	readonly member: MemberView;
	readonly latest: TaskView | undefined;
	readonly active: boolean;
	readonly onPick: () => void;
}) {
	const { t } = useMessages(messages);
	// The session's row facts: its main conversation's run kind (busy while it works).
	const hold = useWorkspace(member.session, ["activity"]);
	const activity = hold.kind === "ready" ? hold.held.data.activity : undefined;
	const run = activity?.summary?.run;
	const working = run === "busy";
	const time =
		latest !== undefined
			? formatClock(latest.updatedAt)
			: activity !== undefined
				? formatClock(activity.touchedAt)
				: "";
	const line = latest !== undefined ? `${t(statusKey(latest.status))} · ${latest.title}` : member.blurb;
	return (
		<button
			type="button"
			className={styles.memberRow}
			data-active={active ? "" : undefined}
			data-agent-team-member={member.id}
			onClick={onPick}
		>
			<span className={styles.avatar} data-assistant={member.assistant ? "" : undefined} aria-hidden="true">
				{member.assistant ? <AutoAwesomeIcon /> : member.name.slice(0, 1)}
			</span>
			<span className={styles.memberBody}>
				<span className={styles.memberTop}>
					<span className={styles.memberName}>{member.name}</span>
					{member.assistant && <span className={styles.badge}>{t("superAgent")}</span>}
					<span className={styles.memberTime}>{time}</span>
				</span>
				<span className={styles.memberLine}>{line}</span>
			</span>
			<span
				className={styles.statusDot}
				data-working={working ? "" : undefined}
				data-run={typeof run === "string" ? run : "idle"}
				aria-hidden="true"
			/>
		</button>
	);
}
